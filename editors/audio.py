"""Mono synthesis and MusicEditor file formats."""
import io
import json
import re
import subprocess
import wave
import zlib
import numpy as np

LIMIT = 16000
RATE = 44100
WAVES = ('Pulse', 'Triangle', 'Sawtooth', 'Sine', 'Noise')
MODES = ('Linear', 'Constant', 'Exponential', 'Smooth')
RANGES = {'Frequency': (20, 8000), 'Volume': (0, 100), 'Duty': (1, 99)}
RATES = (8000, 11025, 16000, 22050, 32000, 44100, 48000)
BITS = (8, 16)
KBPS = (8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160)


def effect(start=1800, end=90, ms=200, shape='Pulse'):
    return dict(kind='Effect', wave=shape, ms=ms, rate=16000, bits=8,
                Frequency=[[0, start, 'Exponential'], [1, end, 'Linear']],
                Volume=[[0, 90, 'Smooth'], [.55, 60, 'Linear'], [1, 0, 'Linear']],
                Duty=[[0, 25, 'Linear'], [1, 50, 'Linear']])


def song():
    return dict(kind='Music', bpm=120, order='A', patterns={'A': [[], [], [], []]},
                channels=[[w, v, False] for w, v in zip(
                    ['Pulse', 'Sine', 'Triangle', 'Noise'], [65, 60, 85, 30])])


def bars(p, name):
    return p.get('bars', {}).get(name, 1)


def total_bars(p, names):
    return sum(bars(p, name) for name in names)


def arrangement(p):
    result = []
    count_bars = 0
    for token in p['order'].split():
        name, sep, count = token.partition('*')
        if name not in p['patterns'] or (sep and not re.fullmatch('[1-9][0-9]{0,3}', count)):
            raise ValueError('Use existing pattern names and positive repeats, e.g. A*4 B')
        repeat = int(count or 1)
        count_bars += repeat*bars(p, name)
        if count_bars*240/p['bpm'] > 900:
            raise ValueError('Arrangement exceeds 15 minutes.')
        result.extend([name] * repeat)
    if not result or len(result)*240/p['bpm'] > 900:
        raise ValueError('Enter an arrangement up to 15 minutes long.')
    return result


def validate(p):
    def check(ok):
        if not ok:
            raise ValueError('Invalid project data or value outside supported range.')

    def integer(x, lo, hi):
        check(type(x) is int and lo <= x <= hi)

    if p['kind'] == 'Effect':
        if 'name' in p:
            name = p['name']
            if not isinstance(name, str) or not re.fullmatch(r'[^<>:"/\\|?*\x00-\x1f]{1,48}', name) or not name.strip('. '):
                raise ValueError('Use 1–48 characters without reserved filename symbols.')
        integer(p['ms'], 1, 30000)
        check(p['wave'] in WAVES and p['rate'] in RATES and p['bits'] in BITS)
        integer(p['rate'], 8000, 48000)
        integer(p['bits'], 8, 16)
        for k, (lo, hi) in RANGES.items():
            prev = -1
            for x, y, mode in p[k]:
                check(prev < x <= 1 and lo <= y <= hi and mode in MODES)
                prev = x
            check(p[k][0][0] == 0 and prev == 1)
    else:
        check(p['kind'] == 'Music' and len(p['channels']) == 4)
        integer(p['bpm'], 30, 300)
        for shape, vol, mute in p['channels']:
            check(shape in WAVES and type(mute) is bool)
            integer(vol, 0, 100)
        for name, lanes in p['patterns'].items():
            integer(bars(p, name), 1, 900*p['bpm']//240)
            steps = 16*bars(p, name)
            check(re.fullmatch(r'[\w-]{1,24}', name) and len(lanes) == 4)
            for lane in lanes:
                for step, pitch, length in lane:
                    integer(step, 0, steps-1)
                    integer(pitch, 24, 95)
                    integer(length, 1, steps-step)
        arrangement(p)
    return p


def rsm(p):
    return b'RSM1' + zlib.compress(json.dumps(p, separators=(',', ':')).encode(), 9)


def decode(data):
    if data.startswith(b'RSM1'):
        stream = zlib.decompressobj()
        data = stream.decompress(data[4:], 4000000)
        if not stream.eof:
            raise ValueError('Incomplete or oversized RSM')
    return validate(json.loads(data))


def curve(points, times):
    out = np.zeros_like(times, dtype=float)
    for (a, v, mode), (b, w, _) in zip(points, points[1:]):
        mask = (times >= a) & (times < b)
        t = (times[mask]-a)/(b-a)
        if mode == 'Constant':
            t *= 0
        elif mode == 'Smooth':
            t = t*t*(3-2*t)
        elif mode == 'Exponential':
            if min(v, w) > 0:
                out[mask] = v*(w/v)**t
                continue
            t = np.expm1(4*t)/np.expm1(4)
        out[mask] = v+(w-v)*t
    out[times >= 1] = points[-1][1]
    return out


def oscillator(shape, phase, duty=.5):
    x = phase % 1
    if shape == 'Pulse':
        return np.where(x < duty, 1., -1.)
    if shape == 'Triangle':
        return 1-4*abs(x-.5)
    if shape == 'Sawtooth':
        return 2*x-1
    if shape == 'Noise':
        return np.random.default_rng(42).uniform(-1, 1, len(x))
    return np.sin(2*np.pi*x)


def fade(x, rate):
    edge = np.linspace(0, 1, min(len(x)//2, rate//500))
    x[:len(edge)] *= edge
    x[::-1][:len(edge)] *= edge
    return x


def synth(p):
    rate = p['rate']
    t = np.arange(round(rate*p['ms']/1000))/rate*1000/p['ms']
    freq = curve(p['Frequency'], t)
    phase = (freq.cumsum()-freq)/rate
    return fade(oscillator(p['wave'], phase, curve(p['Duty'], t)/100)
                * curve(p['Volume'], t)/100, rate)


def tone(shape, pitch, frames, vol):
    phase = np.arange(frames)*440*2**((pitch-69)/12)/RATE
    return fade(oscillator(shape, phase), RATE)*vol/300


def music(p, names):
    size = RATE*240/p['bpm']
    track = np.empty(round(total_bars(p, names)*size), dtype=np.float32)
    cache = {}
    offset = 0
    for name in names:
        start = round(offset*size)
        offset += bars(p, name)
        end = round(offset*size)
        if name not in cache:
            block = np.zeros(int(size*bars(p, name))+1, dtype=np.float32)
            for lane, (shape, vol, mute) in zip(p['patterns'][name], p['channels']):
                if mute:
                    continue
                for step, pitch, length in lane:
                    a, b = round(step*size/16), round((step+length)*size/16)
                    block[a:b] += tone(shape, pitch, b-a, vol)
            cache[name] = np.clip(block, -1, 1, out=block)
        track[start:end] = cache[name][:end-start]
    return track


def pcm(x):
    return (x*32767).astype('<i2').tobytes()


def music_stream(samples):
    """Keep the mono sample format explicit even when the device is stereo."""
    source = io.BytesIO()
    with wave.open(source, 'wb') as f:
        f.setparams((1, 2, RATE, 0, 'NONE', ''))
        f.writeframes(pcm(samples))
    source.seek(0)
    return source


def wav(p):
    buf = io.BytesIO()
    x = synth(p)
    with wave.open(buf, 'wb') as f:
        f.setparams((1, p['bits']//8, p['rate'], 0, 'NONE', ''))
        f.writeframes(pcm(x) if p['bits'] == 16 else ((x+1)*127.5).round().astype('u1').tobytes())
    return buf.getvalue()


def estimate(p, fmt, kbps):
    seconds = p['ms']/1000 if p['kind'] == 'Effect' else total_bars(p, arrangement(p))*240/p['bpm']
    if fmt == 'MP3':
        size = round(seconds*kbps*125)+400
    elif fmt == 'RSM':
        size = len(rsm(p))
    else:
        size = 44+round(p['rate']*p['ms']/1000)*(p['bits']//8)
    return seconds, size


def export(p, fmt, kbps):
    validate(p)
    if fmt == 'MP3':
        fx = p['kind'] == 'Effect'
        rate = p['rate'] if fx else RATE
        samples = synth(p) if fx else music(p, arrangement(p))
        result = subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(rate),
                                 '-ac', '1', '-i', '-', '-ar', '22050' if kbps <= 24 else '44100',
                                 '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-f', 'mp3', '-'],
                                input=pcm(samples), capture_output=True,
                                creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        if result.returncode:
            raise ValueError(result.stderr.decode(errors='replace'))
        return result.stdout
    data = wav(p) if fmt == 'WAV' else rsm(p)
    if len(data) > LIMIT:
        raise ValueError(f'{len(data):,} bytes exceeds the 16,000 byte game limit.')
    return data
