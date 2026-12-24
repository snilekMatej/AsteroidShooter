from copy import deepcopy
from time import monotonic
import os

os.environ['PYGAME_HIDE_SUPPORT_PROMPT'] = '1'
from pygame import mixer


class History:
    def __init__(self, project, path=None):
        self.data = project
        self.saved = deepcopy(project)
        self.path = path
        self.past = []
        self.future = []

    def commit(self, before):
        if before != self.data:
            self.past = self.past[-99:] + [before]
            self.future.clear()

    def undo(self, redo=False):
        source, target = (self.future, self.past) if redo else (self.past, self.future)
        if source:
            target.append(self.data)
            self.data = source.pop()


def shifted(notes, dx, dy, steps=16):
    dx = max(-min(n[0] for n in notes), min(dx, steps-max(n[0]+n[2] for n in notes)))
    dy = max(24-min(n[1] for n in notes), min(dy, 95-max(n[1] for n in notes)))
    return [[x+dx, y+dy, length] for x, y, length in notes]


class Clipboard:
    notes = None
    pattern = None

    def paste(self, step, steps=16):
        return shifted(self.notes, step-min(n[0] for n in self.notes), 0, steps)


class Player:
    active = paused = False

    def stop(self):
        if mixer.get_init():
            mixer.stop()
        self.active = self.paused = False

    def play(self, source, loop=False):
        self.stop()
        if not mixer.get_init():
            mixer.init(44100, -16, 1, 512)
        self.sound = mixer.Sound(file=source)
        self.channel = self.sound.play(-1 if loop else 0)
        if not self.channel:
            raise RuntimeError('No available playback channel')
        self.start = monotonic()
        self.active = True

    def audition(self, source):
        self.stop()
        if not mixer.get_init():
            mixer.init(44100, -16, 1, 512)
        self.note = mixer.Sound(file=source)
        self.note.play()

    def toggle(self):
        if self.paused:
            self.start += monotonic()-self.hold
            self.channel.unpause()
        else:
            self.hold = monotonic()
            self.channel.pause()
        self.paused = not self.paused

    def elapsed(self):
        return ((self.hold if self.paused else monotonic())-self.start) % self.sound.get_length()
