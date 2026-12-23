"""Create original starter projects without replacing existing library files."""
import json
from pathlib import Path
import audio as au


def track(bpm, order, roots, motif):
    p = au.song()
    p.update(bpm=bpm, order=order)
    for i, root in enumerate(roots):
        lead, pad, bass, drums = [], [], [], []
        for j, offset in enumerate(motif):
            if offset is not None:
                lead.append([j*2, root+24+offset, 1 if j%3 else 2])
        for j, offset in enumerate((0, 7, 12, 7)):
            pad.append([4*j, root+12+offset, 4])
            bass.append([4*j, root+(7 if j==3 else 0), 3])
            drums.append([4*j+2, 48, 1])
        p['patterns'][chr(65+i)] = [lead, pad, bass, drums]
    return p


def starters():
    for path, args in {
        'Asteroid/HIT': (320, 55, 85, 'Noise'),
        'Asteroid/KILL': (190, 25, 360, 'Noise'),
        'Asteroid/KILL_SPECIAL': (940, 40, 510, 'Sawtooth'),
        'Player/DEATH': (650, 32, 780, 'Triangle'),
        'Laser/SHOOT': (),
        'Laser/LOW_AMMO': (320, 160, 120, 'Pulse'),
        'Diodes/YELLOW_ALERT': (640, 960, 240, 'Sine'),
    }.items():
        p = au.effect(*args)
        if p['wave'] == 'Noise':
            p['Volume'][1] = [.15, 25, 'Smooth']
        yield path, p
    yield 'Music/Orbit', track(120, 'A B A C A B D C '*2, [36, 39, 41, 34],
                               [0, 7, 12, None, 10, 7, 3, 7])
    yield 'Music/Intercept', track(144, 'A A B C A D C B '*3, [40, 38, 35, 43],
                                   [12, 7, 0, 3, None, 7, 10, 7])
    space = track(80, 'A B C D A C B D A B '*10, [33, 36, 29, 31],
                  [0, None, 7, None, None, 12, None, 10])
    space['channels'] = [['Sine', 40, False], ['Triangle', 30, False],
                         ['Sine', 75, False], ['Noise', 6, True]]
    yield 'Music/SpaceTravel', space


if __name__ == '__main__':
    for name, project in starters():
        base = Path(__file__).resolve().parent / 'audioLib' / name
        base.parent.mkdir(parents=True, exist_ok=True)
        fmt = 'WAV' if project['kind']=='Effect' else 'RSM'
        for suffix, data in [('.json', json.dumps(project, indent=2).encode()),
                             ('.'+fmt.lower(), au.export(project, fmt, 64))]:
            target = base.with_suffix(suffix)
            if not target.exists():
                target.write_bytes(data)
        print(name, au.estimate(project, fmt, 64))
