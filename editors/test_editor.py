from copy import deepcopy
import io
import os
import shutil
import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch
import wave
import numpy as np
import audio as a
from editor_state import History, shifted
from examples import starters


class Formats(unittest.TestCase):
    def test_stereo_note_pitch(self):
        from editor_state import Player, mixer
        with patch.dict(os.environ, {'SDL_AUDIODRIVER':'dummy'}):
            mixer.quit()
            mixer.init(a.RATE, -16, 2)
            self.addCleanup(mixer.quit)
            player = Player()
            p = a.song()
            p['patterns']['A'][1].append([0,69,4])
            player.audition(a.music_stream(a.tone('Sine',69,a.RATE//2,60)))
            self.assertAlmostEqual(player.note.get_length(), .5)
            player.play(a.music_stream(a.music(p,['A'])))
            for sound in (player.note, player.sound):
                samples = np.frombuffer(sound.get_raw(),dtype='<i2')[:a.RATE:2]
                self.assertEqual(np.abs(np.fft.rfft(samples)).argmax()*2,440)

    def test_wave_budget(self):
        p = a.effect()
        self.assertEqual(len(a.wav(p)), 3244)
        p['ms'] = 1000
        with self.assertRaises(ValueError):
            a.export(p, 'WAV', 64)
        for rate in a.RATES:
            for bits in a.BITS:
                p.update(rate=rate, bits=bits, ms=111)
                data = a.export(p, 'WAV', 64)
                self.assertEqual(len(data), a.estimate(p, 'WAV', 64)[1])
                with wave.open(io.BytesIO(data)) as f:
                    self.assertEqual(f.getframerate(), rate)
                    self.assertEqual(f.getsampwidth(), bits//8)

    def test_examples(self):
        for name, p in starters():
            fmt = 'WAV' if p['kind']=='Effect' else 'RSM'
            data = a.export(p, fmt, 64)
            self.assertLessEqual(len(data), 16000)
            if fmt=='RSM':
                self.assertEqual(a.decode(data), p)
                seconds = a.estimate(p, fmt, 64)[0]
                self.assertIn(seconds, (32,40,300))
                samples = a.music(p, a.arrangement(p))
                self.assertEqual(len(samples), seconds*a.RATE)
                self.assertGreater(np.max(samples), .1)

    def test_arrangement(self):
        p = a.song()
        p['order'] = 'A*150'
        self.assertEqual(a.estimate(p,'RSM',64)[0], 300)
        for bad in ['A*0','Q','A**2','A*9999','']:
            p['order'] = bad
            with self.assertRaises(ValueError):
                a.validate(p)

    def test_oversized_rsm(self):
        p = a.song()
        p['patterns'].update({str(i): [[], [], [], []] for i in range(8000)})
        with self.assertRaisesRegex(ValueError, '16,000'):
            a.export(p, 'RSM', 64)

    def test_long_pattern(self):
        p = a.song()
        p['bars'] = {'A':150}
        p['patterns']['A'][0] = [[15,60,8],[2399,69,1]]
        self.assertEqual(a.decode(a.export(p,'RSM',64)), p)
        self.assertEqual(a.estimate(p,'RSM',64)[0],300)
        samples = a.music(p,['A'])
        self.assertEqual(len(samples),300*a.RATE)
        self.assertGreater(samples[2*a.RATE:2*a.RATE+1000].max(), .1)
        self.assertGreater(samples[-1000:].max(), .1)
        p['patterns']['B'] = [[],[],[],[]]
        p['order'] = 'B*2 A'
        self.assertEqual(a.estimate(p,'RSM',64)[0],304)

    def test_curves(self):
        for mode, mid in zip(a.MODES, (5,1,3,5)):
            self.assertAlmostEqual(a.curve([[0,1,mode],[1,9,mode]], np.array([.5]))[0], mid)
        for shape in a.WAVES:
            x = a.synth(a.effect(shape=shape))
            self.assertTrue(np.all(abs(x)<=1))
            self.assertEqual(x[-1], 0)

    def test_history(self):
        h = History(a.effect())
        for i in range(120):
            old = deepcopy(h.data)
            h.data['ms'] = i+1
            h.commit(old)
        self.assertEqual(len(h.past),100)
        h.undo()
        self.assertEqual(h.data['ms'],119)
        h.undo(True)
        self.assertEqual(h.data['ms'],120)
        self.assertEqual(shifted([[1,60,2],[5,68,4]],30,60),[[8,87,2],[12,95,4]])

    @unittest.skipUnless(shutil.which('ffmpeg'), 'FFmpeg unavailable')
    def test_mp3(self):
        for p in (a.effect(), a.song()):
            for rate in (8,64,160):
                self.assertGreater(len(a.export(p,'MP3',rate)),100)


class Interface(unittest.TestCase):
    def setUp(self):
        import main
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        library = patch.object(main, 'LIB', Path(directory.name))
        library.start()
        self.addCleanup(library.stop)

    def test_effect_drag_and_name(self):
        import main
        import json
        from types import SimpleNamespace
        s = main.Studio()
        self.addCleanup(s.destroy)
        s.update()
        path = main.LIB / 'original.json'
        path.write_text(json.dumps(a.effect()))
        s.open_file(path)
        with patch.object(main.simpledialog, 'askstring', return_value='New laser'):
            s.rename_effect()
        self.assertEqual(s.name_label.cget('text'), 'New laser')
        s.save()
        self.assertEqual(a.decode(path.read_bytes())['name'], 'New laser')
        self.assertEqual(list(main.LIB.iterdir()), [path])
        s.parameter('Volume')
        s.p['Volume'] = [[0,80,'Linear'], [.2,40,'Linear'], [.4,50,'Linear'], [1,0,'Linear']]
        s.update()
        def at(i, state=0):
            x,y = s.dots[i]
            return SimpleNamespace(x=round(x), y=round(y), state=state)
        for i in [1,2]:
            s.press(at(i,1))
            s.update()
        self.assertEqual(s.points,{1,2})
        start = at(1)
        s.press(start)
        end = SimpleNamespace(x=start.x+50,y=start.y-20,state=0)
        s.move(end)
        s.key(SimpleNamespace(keysym='x',state=0))
        pts = s.p['Volume']
        self.assertEqual(pts[1][1],40)
        self.assertGreater(pts[1][0],.2)
        self.assertAlmostEqual(pts[2][0]-pts[1][0],.2)
        s.key(SimpleNamespace(keysym='y',state=0))
        self.assertEqual(pts[1][0],.2)
        self.assertGreater(pts[1][1],40)
        s.drag_points(start.x, start.y-round(.30*s.gh), True)
        self.assertEqual(pts[2][1]-pts[1][1],10)
        s.release(end)
        s.undo()
        s.update()
        self.assertEqual(s.p['Volume'][1][1],40)
        s.press(at(1))
        s.drag_points(start.x, at(2).y+3, True)
        self.assertEqual(s.p['Volume'][1][1],50)
        s.key(SimpleNamespace(keysym='Escape',state=0))
        self.assertEqual(s.p['Volume'][1][1],40)

    def test_controls(self):
        import main
        with patch.dict(os.environ, {'SDL_AUDIODRIVER':'dummy'}):
            s = main.Studio()
            self.addCleanup(s.destroy)
            self.addCleanup(s.stop)
            errors = []
            s.report_callback_exception = lambda *exc: errors.append(exc)
            s.update()
            def mouse(action, x, y):
                s.canvas.event_generate('<'+action+'>', x=int(x), y=int(y))
                s.update()
            mouse('Button-1', 140, 70)
            mouse('B1-Motion', 180, 90)
            mouse('ButtonRelease-1', 180, 90)
            self.assertEqual(len(s.p['Frequency']),3)
            self.assertEqual(len(s.book.past),1)
            s.play()
            s.play()
            self.assertTrue(s.player.paused)
            s.play()
            s.stop()
            s.switch('Music')
            s.update()
            mouse('Button-1',60,50)
            mouse('B1-Motion',56+3*s.dx,50)
            mouse('ButtonRelease-1',56+3*s.dx,50)
            self.assertEqual(s.notes[0][2],3)
            s.play()
            s.update()
            self.assertTrue(s.player.active)
            s.stop()
            s.undo()
            self.assertFalse(s.notes)
            s.undo(True)
            self.assertEqual(len(s.notes),1)
            from types import SimpleNamespace
            for key in ('a', 'c', 'v'):
                s.key(SimpleNamespace(keysym=key,state=4,widget=s))
            self.assertEqual([note[0] for note in s.notes], [0,3])
            self.assertEqual(s.notes[0][1:], s.notes[1][1:])
            s.switch('Effect')
            s.undo()
            self.assertEqual(len(s.p['Frequency']),2)
            self.assertFalse(errors, errors)

    def test_right_drag(self):
        import main
        from types import SimpleNamespace
        s = main.Studio()
        self.addCleanup(s.destroy)
        s.switch('Music')
        s.update()
        s.notes.extend([[1,77,2],[4,75,1],[9,70,2]])
        def mouse(event, step, row):
            s.canvas.event_generate('<'+event+'>',x=int(56+s.dx*step),y=int(28+s.dy*row))
            s.update()
        mouse('Button-3',5.5,4)
        mouse('B3-Motion',.5,.5)
        mouse('ButtonRelease-3',.5,.5)
        self.assertEqual(s.selection,{0,1})
        with patch.object(s,'hear'):
            mouse('Button-1',1.5,1.5)
            mouse('B1-Motion',2.5,2.5)
            mouse('ButtonRelease-1',2.5,2.5)
        self.assertEqual(s.notes,[[2,76,2],[5,74,1],[9,70,2]])
        s.key(SimpleNamespace(keysym='c',state=4,widget=s))
        mouse('Button-1',10.5,-.5)
        mouse('ButtonRelease-1',10.5,-.5)
        s.key(SimpleNamespace(keysym='v',state=4,widget=s))
        s.update()
        self.assertEqual(s.notes[-2:],[[10,76,2],[13,74,1]])
        mouse('Button-3',10.5,2.5)
        mouse('ButtonRelease-3',10.5,2.5)
        self.assertEqual(len(s.notes),4)

    def test_long_roll(self):
        import main
        with patch.dict(os.environ, {'SDL_AUDIODRIVER':'dummy'}):
            s = main.Studio()
            self.addCleanup(s.destroy)
            self.addCleanup(s.stop)
            s.switch('Music')
            s.update()
            s.resize_pattern(150,True)
            s.update()
            s.jump(150)
            s.default_length('8')
            with patch.object(s.player,'audition',wraps=s.player.audition) as preview:
                s.canvas.event_generate('<Button-1>',x=60,y=50)
                s.canvas.event_generate('<ButtonRelease-1>',x=60,y=50)
                preview.assert_called_once()
            self.assertEqual(s.notes[0][::2],[2384,8])
            s.set_length(12)
            self.assertEqual(s.notes[0][2],12)
            s.play(True)
            self.assertAlmostEqual(s.player.sound.get_length(),2)
            s.update()
            self.assertEqual(s.offset,2384)

