"""MusicEditor desktop interface."""
from copy import deepcopy
import io
import json
from pathlib import Path
import tkinter as tk
from tkinter import ttk, filedialog, messagebox, simpledialog

import numpy as np
import audio as au
from editor_state import History, Clipboard, Player, shifted

LIB = Path(__file__).resolve().parent / 'audioLib'
BG, PANEL, GRID = '#111622', '#1b2435', '#303c51'
FG, DIM, MINT, RED = '#ecf1ff', '#a6b6d0', '#64e6c1', '#ff687e'
COLORS = (MINT, '#ffbe74', '#a9a0ff', '#67c8ff')


def row(parent):
    f = ttk.Frame(parent)
    f.pack(fill='x', pady=4)
    return f


def label(f, title, color=DIM):
    w = ttk.Label(f, text=title, foreground=color)
    w.pack(side='left', padx=5)
    return w


def button(f, title, action, primary=False):
    w = ttk.Button(f, text=title, command=action, style='Go.TButton' if primary else 'TButton')
    w.pack(side='left', padx=2)
    return w


def choice(f, value, options, action, width=9):
    w = ttk.Combobox(f, values=tuple(options), width=width, state='readonly')
    w.set(value)
    w.pack(side='left', padx=3)
    w.bind('<<ComboboxSelected>>', lambda e: action(w.get()))
    w.bind('<MouseWheel>', lambda e: 'break')
    return w


def field(f, value, action, width=6):
    w = ttk.Entry(f, width=width)
    w.insert(0, str(value))
    w.pack(side='left', padx=3)

    def commit(event):
        nonlocal value
        if w.winfo_exists() and w.get() != str(value):
            new = w.get()
            previous, value = value, new
            if not action(new):
                value = previous
                w.delete(0, 'end')
                w.insert(0, str(value))
        if event.type == tk.EventType.KeyPress:
            w.winfo_toplevel().focus_set()
        return 'break'
    w.bind('<Return>', commit)
    w.bind('<FocusOut>', commit)
    return w


class Studio(tk.Tk):
    def __init__(self):
        super().__init__()
        self.geometry('1220x780')
        self.minsize(1000, 650)
        self.configure(bg=BG)
        self.option_add('*Font', '{Segoe UI} 10')
        style = ttk.Style()
        style.theme_use('clam')
        style.configure('.', background=BG, foreground=FG, borderwidth=0,
                        fieldbackground=PANEL, arrowcolor=FG, padding=4)
        style.configure('TFrame', padding=0)
        style.configure('TButton', background=GRID, padding=(10, 7), width=0)
        style.map('TButton', background=[('active', '#455671')])
        style.configure('Go.TButton', background=MINT, foreground=BG)
        style.map('Go.TButton', background=[('active', '#96ffdf')])
        style.map('TCombobox', fieldbackground=[('readonly', PANEL)],
                  foreground=[('readonly', FG)], selectbackground=[('readonly', PANEL)])
        style.configure('Treeview', background=PANEL, fieldbackground=PANEL, rowheight=27)
        style.map('Treeview', background=[('selected', GRID)])
        style.map('TCheckbutton', background=[('active', GRID)])
        self.books = {'Effect': History(au.effect()), 'Music': History(au.song())}
        self.formats = {'Effect': 'WAV', 'Music': 'RSM'}
        self.kbps = 64
        self.mode = 'Effect'
        self.pattern = 'A'
        self.channel = self.point = self.step = 0
        self.offset = 0
        self.note_length = 1
        self.param = 'Frequency'
        self.selection = set()
        self.points = set()
        self.axis = None
        self.clip = Clipboard()
        self.player = Player()
        self.loop = tk.BooleanVar()
        self.scope = 'Song'
        self.drag = None
        self.preview = None
        self.full = False
        self.status = tk.StringVar(value='Ready')
        top = row(self)
        label(top, '  MUSICEDITOR   /   03   ', MINT).configure(font=('Segoe UI', 13, 'bold'))
        for title, action in [('New', self.new), ('Open', self.open_file), ('Save', self.save),
                              ('Save as', lambda: self.save(True)), ('Undo', self.undo),
                              ('Redo', lambda: self.undo(True))]:
            button(top, title, action)
        self.effect_tab = button(top, 'Sound effects', lambda: self.switch('Effect'))
        self.music_tab = button(top, 'Music', lambda: self.switch('Music'))
        pane = tk.PanedWindow(self, bg=GRID, sashwidth=5, bd=0)
        pane.pack(fill='both', expand=True)
        sidebar = ttk.Frame(pane, padding=6)
        pane.add(sidebar, width=218, minsize=95)
        header = row(sidebar)
        label(header, 'LIBRARY', MINT)
        button(header, 'Refresh', self.refresh)
        self.tree = ttk.Treeview(sidebar, show='tree')
        self.tree.column('#0', width=140, minwidth=40)
        scroll = ttk.Scrollbar(sidebar, command=self.tree.yview)
        scroll.pack(side='right', fill='y')
        self.tree.configure(yscrollcommand=scroll.set)
        self.tree.pack(fill='both', expand=True)
        self.tree.bind('<Double-1>', self.library)
        self.tree.bind('<Return>', self.library)
        self.refresh()
        self.body = ttk.Frame(pane, padding=10)
        pane.add(self.body, minsize=765, stretch='always')
        ttk.Label(self, textvariable=self.status, foreground=DIM).pack(fill='x', padx=9)
        self.protocol('WM_DELETE_WINDOW', self.close)
        self.bind('<KeyPress>', self.key)
        self.bind('<KeyRelease-Control_L>', self.release_snap)
        self.bind('<KeyRelease-Control_R>', self.release_snap)
        self.bind_all('<ButtonPress-1>', self.focus_click, add='+')
        self.bind_class('TButton', '<space>', self.space)
        self.build()
        self.timer = self.after(25, self.tick)

    def destroy(self):
        self.after_cancel(self.timer)
        super().destroy()

    @property
    def book(self):
        return self.books[self.mode]

    @property
    def p(self):
        return self.book.data

    @property
    def lanes(self):
        return self.p['patterns'][self.pattern]

    @property
    def notes(self):
        return self.lanes[self.channel]

    def focus_click(self, e):
        if isinstance(self.focus_get(), ttk.Entry) and not isinstance(e.widget, ttk.Entry):
            self.focus_set()

    def space(self, event):
        self.play()
        return 'break'

    def refresh(self):
        LIB.mkdir(exist_ok=True)
        self.tree.delete(*self.tree.get_children())
        for path in sorted(LIB.rglob('*')):
            if path.is_dir() or path.suffix.lower() in ('.wav', '.json', '.rsm', '.mp3'):
                parent = '' if path.parent == LIB else str(path.parent)
                self.tree.insert(parent, 'end', iid=str(path), text=path.name, open=True)

    def library(self, event):
        path = Path(self.tree.focus())
        if path.is_file():
            self.open_file(path)

    def discard(self, mode):
        h = self.books[mode]
        return h.data == h.saved or messagebox.askyesno('Unsaved edits', f'Discard {mode} changes?')

    def close(self):
        if all(self.discard(k) for k in self.books):
            self.stop()
            self.destroy()

    def new(self):
        if self.discard(self.mode):
            self.books[self.mode] = History(au.effect() if self.mode == 'Effect' else au.song())
            self.switch(self.mode)

    def switch(self, mode):
        self.stop()
        self.offset = self.step = 0
        self.points.clear()
        self.mode = mode
        self.selection.clear()
        self.point = 0
        self.build()

    def open_file(self, path=None):
        path = path or filedialog.askopenfilename(initialdir=LIB,
                   filetypes=[('Audio library', '*.json *.rsm *.wav *.mp3')])
        if not path:
            return
        path = Path(path)
        try:
            if path.suffix.lower() in ('.wav', '.mp3'):
                self.stop()
                self.player.play(str(path), self.loop.get())
                self.preview = path
                self.transport.configure(text='Pause')
                self.status.set(f'Previewing {path.name}')
                return
            p = au.decode(path.read_bytes())
            mode = p['kind']
            if self.discard(mode):
                self.books[mode] = History(p, path if path.suffix.lower() == '.json' else None)
                if mode == 'Music':
                    self.pattern = next(iter(p['patterns']))
                self.switch(mode)
                self.status.set(f'Opened {path.name}')
        except Exception as exc:
            messagebox.showerror('Cannot open file', str(exc))

    def save(self, ask=False, exporting=False):
        fmt = self.formats[self.mode] if exporting else 'JSON'
        try:
            if exporting:
                data = au.export(self.p, fmt, self.kbps)
                if len(data) > au.LIMIT and not messagebox.askyesno('Oversized MP3',
                        f'{len(data):,} bytes exceeds 16,000. Save a listening copy?'):
                    return
            else:
                data = json.dumps(self.p, indent=2).encode()
            path = self.book.path
            if ask or exporting or not path:
                ext = '.'+fmt.lower()
                path = filedialog.asksaveasfilename(initialdir=path.parent if path else LIB,
                    initialfile=self.suggest_name(ext), defaultextension=ext,
                    filetypes=[(fmt, '*'+ext)])
            if path:
                path = Path(path)
                if path.suffix.lower() != '.'+fmt.lower():
                    raise ValueError(f'Choose a filename ending in .{fmt.lower()}')
                path.write_bytes(data)
                if not exporting:
                    self.book.path = path
                    self.book.saved = deepcopy(self.p)
                    if self.mode == 'Effect':
                        self.update_name()
                self.refresh()
                self.stats()
                self.status.set(f'Saved {path}  ·  {len(data):,} bytes')
        except Exception as exc:
            messagebox.showerror('Cannot save', str(exc))

    def edit(self, change, rebuild=True):
        before = deepcopy(self.p)
        try:
            change()
            au.validate(self.p)
        except (ValueError, TypeError, OverflowError) as exc:
            self.book.data = before
            messagebox.showerror('Invalid edit', str(exc))
            return
        self.stop()
        self.book.commit(before)
        if rebuild:
            self.build()
        else:
            self.stats()
            self.draw()
        return True

    def set_value(self, key, value):
        return self.edit(lambda: self.p.update({key: int(value) if type(self.p[key]) is int else value}), False)

    def undo(self, redo=False):
        self.stop()
        self.points.clear()
        self.book.undo(redo)
        self.selection.clear()
        self.point = 0
        self.build()

    def option(self, key, value):
        setattr(self, key, value)
        self.build()

    def build(self):
        self.drag = None
        self.box = None
        for child in self.body.winfo_children():
            child.destroy()
        fx = self.mode == 'Effect'
        if fx:
            header = row(self.body)
            label(header, 'EFFECT')
            self.name_label = label(header, '', MINT)
            self.name_label.configure(font=('Segoe UI', 12, 'bold'))
            button(header, 'Rename', self.rename_effect)
            self.file_label = label(header, '')
            self.update_name()
        for tab, active in ((self.effect_tab, fx), (self.music_tab, not fx)):
            tab.configure(style='Go.TButton' if active else 'TButton')
        top = row(self.body)
        self.transport = button(top, 'Pause' if self.player.active and not self.player.paused else 'Play',
                                self.play, True)
        button(top, 'Stop', self.stop)
        ttk.Checkbutton(top, text='Loop', variable=self.loop, command=self.stop).pack(side='left')
        if fx:
            choice(top, self.p['wave'], au.WAVES, lambda v: self.set_value('wave', v))
            label(top, 'Duration (ms)')
            field(top, self.p['ms'], lambda v: self.set_value('ms', v))
            label(top, 'Sample rate (Hz)')
            choice(top, self.p['rate'], au.RATES, lambda v: self.set_value('rate', v), 6)
            label(top, 'Bits/sample')
            choice(top, self.p['bits'], au.BITS, lambda v: self.set_value('bits', v), 3)
            self.effect_controls()
        else:
            if self.pattern not in self.p['patterns']:
                self.pattern = next(iter(self.p['patterns']))
            self.music_controls(top)
        bottom = row(self.body)
        bottom.pack_configure(side='bottom')
        fmt = self.formats[self.mode]
        choice(bottom, fmt, ('WAV' if fx else 'RSM', 'MP3'), self.format_changed, 5)
        if fmt == 'MP3':
            choice(bottom, self.kbps, au.KBPS, lambda v: self.option('kbps', int(v)), 4)
            label(bottom, 'kbps')
        button(bottom, 'Export', lambda: self.save(exporting=True), True)
        self.info = label(bottom, '')
        self.stats()
        self.canvas = tk.Canvas(self.body, bg=PANEL, highlightthickness=0, height=200)
        self.canvas.pack(fill='both', expand=True, pady=5)
        for event, fn in [('<Configure>', self.draw), ('<Button-1>', self.press),
                          ('<B1-Motion>', self.move), ('<ButtonRelease-1>', self.release),
                          ('<Button-3>', self.right_press), ('<B3-Motion>', self.right_move),
                          ('<ButtonRelease-3>', self.right_release), ('<MouseWheel>', self.scroll)]:
            self.canvas.bind(event, fn)

    def format_changed(self, fmt):
        self.formats[self.mode] = fmt
        self.build()

    def stats(self):
        dirty = '*' if self.book.saved != self.p else ''
        self.title(f'{dirty}{self.book.path or "Untitled"}  —  MusicEditor')
        fmt = self.formats[self.mode]
        sec, size = au.estimate(self.p, fmt, self.kbps)
        self.info.configure(text=f'{sec:.3f} s     {"≈ " if fmt=="MP3" else ""}{size:,} / 16,000 B    {size/160:.1f}%',
                            foreground=RED if size > au.LIMIT else MINT)

    def effect_name(self):
        return self.p.get('name') or (self.book.path.stem if self.book.path else 'Untitled')

    def suggest_name(self, ext):
        name = self.p.get('name') if self.mode == 'Effect' else None
        if not name and self.book.path:
            name = self.book.path.stem
        return name+ext if name else ''

    def update_name(self):
        self.name_label.configure(text=self.effect_name())
        self.file_label.configure(text=self.book.path.name if self.book.path else 'Unsaved project')

    def rename_effect(self):
        name = simpledialog.askstring('Rename effect', 'Effect name (keeps the existing file in place)',
                                      initialvalue=self.effect_name(), parent=self)
        if name is not None:
            self.edit(lambda: self.p.update(name=name.strip()))

    def effect_controls(self):
        f = row(self.body)
        choice(f, self.param, au.RANGES, self.parameter, 11)
        x, y, mode = self.p[self.param][self.point]
        label(f, 'Time %')
        field(f, round(x*100, 4), lambda v: self.exact(0, v))
        label(f, 'Hz' if self.param == 'Frequency' else 'Value %')
        field(f, round(y, 3), lambda v: self.exact(1, v), 8)
        label(f, 'To next')
        choice(f, mode, au.MODES, lambda v: self.exact(2, v), 12)
        label(row(self.body), 'Click to add   ·   Shift-click to select   ·   X / Y constrain drag   ·   Hold Ctrl to snap   ·   Right-click to remove')

    def parameter(self, value):
        self.points.clear()
        self.point = 0
        self.option('param', value)

    def exact(self, index, value):
        def change():
            pt = self.p[self.param][self.point]
            pt[index] = value if index == 2 else float(value)/(100 if index == 0 else 1)
        return self.edit(change, index == 2)

    def music_controls(self, top):
        self.offset = min(self.offset, self.steps-16)
        self.step = min(self.step, self.steps-1)
        choice(top, self.scope, ('Song', 'Pattern'), self.change_scope, 8)
        label(top, 'BPM')
        field(top, self.p['bpm'], lambda v: self.set_value('bpm', v), 4)
        choice(top, self.pattern, self.p['patterns'], self.pick, 9)
        button(top, '+ Pattern', self.add_pattern)
        button(top, 'Rename', lambda: self.add_pattern(rename=True))
        f = row(self.body)
        label(f, 'Arrangement')
        field(f, self.p['order'], lambda v: self.set_value('order', v), 44).pack_configure(fill='x', expand=True)
        label(f, 'e.g. A*4 B*2')
        f = row(self.body)
        for i, (wave, vol, mute) in enumerate(self.p['channels']):
            button(f, f'{i+1} {"×" if mute else wave}', lambda i=i: self.pick(self.pattern, i), i==self.channel)
        wave, vol, mute = self.p['channels'][self.channel]
        choice(f, wave, au.WAVES, lambda v: self.instrument(0, v))
        label(f, 'Vol %')
        field(f, vol, lambda v: self.instrument(1, v), 4)
        button(f, 'Unmute' if mute else 'Mute', lambda: self.instrument(2, not mute))
        f = row(self.body)
        label(f, 'Pattern bars')
        field(f, self.steps//16, self.resize_pattern, 5)
        button(f, '5 min', lambda: self.resize_pattern(round(self.p['bpm']*5/4), True))
        button(f, '‹', lambda: self.jump(self.offset//16))
        self.bar_label = label(f, '', MINT)
        button(f, '›', lambda: self.jump(self.offset//16+2))
        button(f, 'Play from bar', lambda: self.play(True))
        label(f, 'Length (1/16)')
        field(f, self.note_length, self.default_length, 5)
        button(f, 'Set selected', lambda: self.set_length(self.note_length))
        label(row(self.body), 'Right-drag to select   ·   Drag selection to move   ·   Ctrl+C / Ctrl+V   ·   Right-click deletes   ·   Shift + wheel changes bar')
        self.timeline = ttk.Scrollbar(self.body, orient='horizontal', command=self.scroll_time)
        self.timeline.pack(side='bottom', fill='x')

    @property
    def steps(self):
        return 16*au.bars(self.p, self.pattern)

    def resize_pattern(self, value, rebuild=False):
        def change():
            count = int(value)
            if count < 1 or count*240/self.p['bpm'] > 900:
                raise ValueError('Enter a positive bar count up to 15 minutes.')
            if any(x+n > count*16 for lane in self.lanes for x,_,n in lane):
                raise ValueError('Move or shorten notes beyond the new end first.')
            self.p.setdefault('bars', {})[self.pattern] = count
            self.offset = min(self.offset, (count-1)*16)
            self.step = min(self.step, count*16-1)
        return self.edit(change, rebuild)

    def default_length(self, value):
        try:
            length = int(value)
            if not 1 <= length <= self.steps:
                raise ValueError
        except ValueError:
            messagebox.showerror('Note length', f'Enter 1 to {self.steps} sixteenth notes.')
            return False
        self.note_length = length
        return True

    def set_length(self, length):
        if not self.selection:
            self.status.set('Select notes first with Shift-click.')
            return False
        def change():
            for i in self.selection:
                note = self.notes[i]
                note[2] = min(length, self.steps-note[0])
        return self.edit(change, False)

    def jump(self, bar):
        self.offset = min(self.steps-16, max(0, (bar-1)*16))
        self.step = self.offset
        self.draw()

    def scroll_time(self, command, amount, *units):
        bar = round(float(amount)*self.steps/16) if command=='moveto' else self.offset//16+int(amount)
        self.jump(bar+1)

    def hear(self, note):
        shape, volume, mute = self.p['channels'][self.channel]
        if mute:
            self.status.set('Channel muted')
            return
        frames = round(au.RATE * min(.75, note[2]*15/self.p['bpm']))
        try:
            self.player.audition(au.music_stream(au.tone(shape, note[1], frames, volume)))
        except Exception as exc:
            self.status.set(f'Cannot preview note — {exc}')

    def instrument(self, i, value):
        def change():
            self.p['channels'][self.channel][i] = int(value) if i == 1 else value
        return self.edit(change, i != 1)

    def change_scope(self, value):
        self.stop()
        self.scope = value

    def pick(self, name, channel=None):
        self.stop()
        if name != self.pattern:
            self.offset = self.step = 0
        self.selection.clear()
        if channel is not None:
            self.channel = channel
        self.option('pattern', name)

    def add_pattern(self, lanes=None, rename=False):
        name = simpledialog.askstring('Pattern', 'Unique name (letters, digits, _ or -)')
        if not name:
            return
        if name in self.p['patterns']:
            return messagebox.showerror('Pattern', 'Name already in use')
        def change():
            patterns = self.p['patterns']
            if rename:
                patterns[name] = patterns.pop(self.pattern)
                if self.pattern in self.p.get('bars', {}):
                    self.p['bars'][name] = self.p['bars'].pop(self.pattern)
                tokens = [s.partition('*') for s in self.p['order'].split()]
                self.p['order'] = ' '.join((name if a == self.pattern else a)+b+c for a,b,c in tokens)
            else:
                patterns[name] = deepcopy(lanes or [[], [], [], []])
                if lanes:
                    self.p.setdefault('bars', {})[name] = self.clip.bars
        self.selection.clear()
        self.edit(change)
        if name in self.p['patterns']:
            self.pick(name)

    high = 78

    def draw(self, event=None):
        c = self.canvas
        c.delete('all')
        self.w = max(16, c.winfo_width()-72)
        self.h = max(30, c.winfo_height()-40)
        if self.mode == 'Effect':
            self.graph()
        else:
            self.roll()

    def graph(self):
        c = self.canvas
        self.gh = h = self.h*.66
        lo, hi = au.RANGES[self.param]
        def y(v):
            ratio = np.log(v/lo)/np.log(hi/lo) if lo == 20 else (v-lo)/(hi-lo)
            return 20+h*(1-ratio)
        for v in ([20, 50, 100, 200, 500, 1000, 2000, 4000, 8000] if lo == 20 else np.linspace(lo, hi, 6)):
            c.create_text(48, y(v), text=f'{v:g}', fill=DIM, anchor='e')
            c.create_line(56, y(v), 56+self.w, y(v), fill=GRID)
        for i in range(9):
            x = 56+self.w*i/8
            c.create_line(x, 20, x, h+20, fill=GRID)
            c.create_text(x, h+35, text=f'{self.p["ms"]*i/8:g}', fill=DIM)
        points = self.p[self.param]
        times = np.linspace(0, 1, self.w+1)
        c.create_line(*np.column_stack((56+times*self.w, y(au.curve(points, times)))).ravel(),
                      fill=MINT, width=2)
        self.dots = []
        for i, (t, v, _) in enumerate(points):
            a, b = 56+t*self.w, y(v)
            self.dots.append((a,b))
            if i in self.points:
                c.create_oval(a-10,b-10,a+10,b+10,outline=COLORS[1],width=2)
            c.create_oval(a-6,b-6,a+6,b+6,fill=FG if i==self.point else MINT, outline=BG)
        if self.drag and self.guide:
            gx, gy = self.guide
            if self.pointer[2] and self.axis != 'y':
                for key in au.RANGES:
                    if key != self.param:
                        for t, _, _ in self.p[key]:
                            x = 56+t*self.w
                            c.create_line(x,20,x,30,fill=COLORS[1],width=2)
            if gx is not None:
                c.create_line(gx,20,gx,20+h,fill=COLORS[1],dash=(4,3))
            if gy is not None:
                c.create_line(56,gy,56+self.w,gy,fill=COLORS[1],dash=(4,3))
        for i, freq in enumerate((32.7,65.4,130.8,261.6,523.3,1046.5,2093,4186)):
            c.create_text(65+self.w*i/7, h+59, text=f'C{i+1} {freq:.0f} Hz', fill=COLORS[3])
        mid = (h+self.h+100)/2
        amp = max(8,(self.h-h-46)/2)
        c.create_text(28, mid, text='PCM', fill=DIM)
        if self.drag and self.p['ms'] > 1500:
            return
        samples = au.synth(self.p)
        bins = min(len(samples), self.w)
        idx = np.arange(bins)*len(samples)//bins
        for i,(a,b) in enumerate(zip(np.minimum.reduceat(samples,idx), np.maximum.reduceat(samples,idx))):
            x = 56+i*self.w/bins
            c.create_line(x, mid-a*amp, x, mid-b*amp-1, fill=COLORS[2])

    def roll(self):
        c = self.canvas
        self.timeline.set(self.offset/self.steps, (self.offset+16)/self.steps)
        self.bar_label.configure(text=f'Bar {self.offset//16+1} / {self.steps//16}')
        self.dx = dx = self.w/16
        self.dy = dy = self.h/24
        for i in range(24):
            pitch = self.high-i
            note = ('C','C#','D','D#','E','F','F#','G','G#','A','A#','B')[pitch%12]
            y = 28+i*dy
            c.create_rectangle(0,y,56+self.w,y+dy,fill=BG if '#' in note else PANEL,outline=GRID)
            c.create_text(27,y+dy/2,text=note+str(pitch//12-1), fill=FG if note=='C' else DIM)
        for i in range(17):
            x = 56+i*dx
            c.create_line(x,28,x,28+self.h,fill='#53647c' if i%4==0 else GRID)
            if i<16:
                c.create_text(x+dx/2,14,text=str(self.offset+i+1),fill=MINT if self.offset+i==self.step else DIM)
        for j in [i for i in range(4) if i!=self.channel]+[self.channel]:
            for i,(step,pitch,length) in enumerate(self.lanes[j]):
                if self.high-24 < pitch <= self.high and step < self.offset+16 and step+length > self.offset:
                    x, y = 56+(step-self.offset)*dx, 28+(self.high-pitch)*dy
                    active = j==self.channel
                    c.create_rectangle(max(56,x)+1,y+1,min(56+self.w,x+length*dx)-1,y+dy-1,
                        fill=FG if active and i in self.selection else COLORS[j] if active else GRID,
                        outline=FG if active and i in self.selection else COLORS[j], width=2)
                    if active:
                        c.create_line(x+length*dx-6,y+3,x+length*dx-6,y+dy-3,fill=BG)

    def scroll(self, e):
        if self.box:
            return
        if self.mode == 'Music':
            if e.state & 1:
                self.jump(self.offset//16+(2 if e.delta<0 else 0))
                return
            self.high = min(95,max(47,self.high-(3 if e.delta<0 else -3)))
            self.draw()

    def hit(self, e):
        if self.mode == 'Effect':
            return next((i for i,(x,y) in enumerate(self.dots) if abs(e.x-x)<9 and abs(e.y-y)<9), None)
        return next((i for i in reversed(range(len(self.notes))) if
                     self.notes[i][0] <= self.offset+(e.x-56)/self.dx < self.notes[i][0]+self.notes[i][2]
                     and self.notes[i][1] == self.high-(e.y-28)//self.dy), None)

    def coords(self, e):
        x = min(1,max(0,(e.x-56)/self.w))
        f = min(1,max(0,1-(e.y-20)/self.gh))
        lo, hi = au.RANGES[self.param]
        return x, round(lo*(hi/lo)**f if lo==20 else lo+(hi-lo)*f, 2)

    def right_press(self, e):
        if self.drag:
            return
        if self.mode == 'Effect':
            return self.remove(e)
        if 56 <= e.x < 56+self.w and 28 <= e.y < 28+self.h:
            self.stop()
            self.focus_set()
            self.box = (e.x, e.y, e.time, self.selection.copy(), bool(e.state & 1))
            self.box_moved = False

    def right_move(self, e):
        if not self.box:
            return
        x, y, _, previous, add = self.box
        if not self.box_moved and max(abs(x-e.x), abs(y-e.y)) < 4:
            return
        self.box_moved = True
        left, right = sorted((x, min(56+self.w, max(56, e.x))))
        top, bottom = sorted((y, min(28+self.h, max(28, e.y))))
        start = self.offset+(left-56)/self.dx
        end = self.offset+(right-56)/self.dx
        self.selection = previous.copy() if add else set()
        for i, (step,pitch,length) in enumerate(self.notes):
            row_y = 28+(self.high-pitch)*self.dy
            if step < end and step+length > start and row_y < bottom and row_y+self.dy > top:
                self.selection.add(i)
        self.draw()
        self.canvas.create_rectangle(left,top,right,bottom,outline=MINT,width=2,
                                     dash=(5,3),tags='selection_box')
        self.status.set(f'{len(self.selection)} notes selected   ·   Ctrl+C to copy')

    def right_release(self, e):
        if not self.box:
            return
        self.right_move(e)
        x, y, time, _, _ = self.box
        self.box = None
        self.canvas.delete('selection_box')
        if not self.box_moved and e.time-time < 400 and 56 <= e.x < 56+self.w:
            self.remove(e)

    def press(self, e):
        if self.box:
            return
        self.stop()
        self.focus_set()
        i = self.hit(e)
        before = deepcopy(self.p)
        if self.mode == 'Effect':
            pts = self.p[self.param]
            if i is not None and e.state & 1:
                self.points.symmetric_difference_update({i})
                self.point = i if i in self.points else min(self.points, default=0)
                self.build()
                return
            if i is None:
                x,y = self.coords(e)
                if not 0<x<1 or not 20<=e.y<=20+self.gh or any(abs(t-x)<.0001 for t,*_ in pts):
                    return
                i = sum(t<x for t,*_ in pts)
                pts.insert(i,[x,y,pts[i-1][2]])
                self.points.clear()
            if i not in self.points:
                self.points = {i}
            self.axis = self.guide = None
            self.origin = deepcopy(pts)
            self.pointer = (e.x, e.y, bool(e.state & 4))
            self.point = i
            kind = 'point'
        else:
            if not 56<=e.x<56+self.w:
                return
            self.step = self.offset+int((e.x-56)/self.dx)
            if not 28<=e.y<28+self.h:
                self.draw()
                return
            if i is not None and e.state & 1:
                self.selection.symmetric_difference_update({i})
                self.draw()
                return
            if i is None:
                i = len(self.notes)
                self.notes.append([self.step, self.high-int((e.y-28)/self.dy), min(self.note_length,self.steps-self.step)])
                kind = 'resize'
            else:
                x,_,length = self.notes[i]
                kind = 'resize' if 56+(x+length-self.offset)*self.dx-e.x<12 else 'move'
            self.hear(self.notes[i])
            if i not in self.selection:
                self.selection = {i}
        self.drag = before,kind,i,e.x,e.y
        self.draw()

    def move(self, e):
        if not self.drag:
            return
        before,kind,i,x,y = self.drag
        if kind == 'point':
            self.drag_points(e.x, e.y, bool(e.state & 4))
            return
        elif kind == 'resize':
            n = self.notes[i]
            n[2] = min(self.steps-n[0],max(1,self.offset+round((e.x-56)/self.dx)-n[0]))
            self.status.set(f'Length {n[2]} steps   ·   {n[2]*15/self.p["bpm"]:.3f} s')
        else:
            old = before['patterns'][self.pattern][self.channel]
            indices = sorted(self.selection)
            group = [old[j] for j in indices]
            for j,n in zip(indices,shifted(group,round((e.x-x)/self.dx),round((y-e.y)/self.dy),self.steps)):
                self.notes[j] = n
        self.draw()
        self.stats()

    def release_snap(self, event):
        if self.drag and self.drag[1]=='point':
            self.drag_points(*self.pointer[:2], False)

    def drag_points(self, x, y, snap):
        self.pointer = x, y, snap
        _, _, anchor, start_x, start_y = self.drag
        pts, original = self.p[self.param], self.origin
        lo, hi = au.RANGES[self.param]
        log = self.param == 'Frequency'

        def height(v):
            return np.log(v/lo)/np.log(hi/lo) if log else (v-lo)/(hi-lo)

        def value(h):
            return float(lo*(hi/lo)**h if log else lo+(hi-lo)*h)

        # Translate in graph space so a frequency group retains its pitch intervals.
        t, v, _ = original[anchor]
        dx = (x-start_x)/self.w
        dy = (start_y-y)/self.gh
        gx = gy = target = None
        if snap:
            fixed = [p for j,p in enumerate(original) if j not in self.points]
            times = [p[0] for key in au.RANGES if key != self.param for p in self.p[key]]
            nearest = min(times, key=lambda a: abs(a-t-dx))
            if abs(nearest-t-dx)*self.w <= 10:
                dx = nearest-t
                gx = nearest
            if fixed:
                dist = lambda p: abs(height(p[1])-height(v)-dy)
                near = min(fixed, key=dist)
                if dist(near)*self.gh <= 10:
                    target = near[1]
                    dy = height(target)-height(v)

        # Endpoints stay at 0 and 1. Never let a point cross its neighbour.
        left = right = 0
        if self.axis != 'y' and not self.points.intersection({0,len(pts)-1}):
            gap = 1/self.w
            left = max(min(0, original[j-1][0]+gap-original[j][0])
                       for j in self.points if j-1 not in self.points)
            right = min(max(0, original[j+1][0]-gap-original[j][0])
                        for j in self.points if j+1 not in self.points)
        if not left <= dx <= right or self.axis == 'y':
            gx = None
        dx = min(right, max(left, dx))
        heights = [height(original[j][1]) for j in self.points]
        bottom, top = -min(heights), 1-max(heights)
        if self.axis == 'x' or not bottom <= dy <= top:
            target = None
        dy = 0 if self.axis == 'x' else min(top,max(bottom,dy))
        for j in self.points:
            a,b,_ = original[j]
            pts[j][0] = a+dx
            pts[j][1] = round(value(height(b)+dy), 6) if dy else b
        if gx is not None:
            pts[anchor][0] = gx
            gx = 56+gx*self.w
        if target is not None:
            pts[anchor][1] = target
            gy = 20+(1-height(target))*self.gh
        self.guide = gx, gy
        a,b,_ = pts[anchor]
        axis = (self.axis or 'xy').upper()
        self.status.set(f'{len(self.points)} selected   ·   {axis}   ·   {a*self.p["ms"]:.2f} ms   ·   {b:g}'
                        + ('   ·   Ctrl snap' if snap else ''))
        self.draw()
        self.stats()

    def release(self, e):
        if self.drag:
            if self.drag[1]=='point' and (e.x,e.y)==self.drag[3:] and len(self.points)>1:
                self.points = {self.point}
            self.book.commit(self.drag[0])
            self.drag = None
            if self.mode == 'Effect':
                self.build()
            else:
                self.stats()

    def remove(self, e=None):
        if self.mode == 'Effect':
            i = self.hit(e) if e else self.point
            indices = {i} if e or not self.points else self.points.copy()
            removable = indices.intersection(range(1, len(self.p[self.param])-1))
            if removable:
                self.points.clear()
                self.point = 0
                self.edit(lambda: [self.p[self.param].pop(j) for j in sorted(removable, reverse=True)])
        else:
            if e:
                i = self.hit(e)
                if i is None:
                    return
                self.selection = {i}
            indices = sorted(self.selection, reverse=True)
            self.selection.clear()
            self.edit(lambda: [self.notes.pop(i) for i in indices])

    def key(self, e):
        k, ctrl, shift = e.keysym.lower(), e.state&4, e.state&1
        if self.box:
            if k == 'escape':
                self.selection = self.box[3]
                self.box = None
                self.draw()
                self.status.set('Selection cancelled')
            return 'break'
        if self.drag and self.drag[1]=='point':
            if k in ('x','y'):
                self.axis = None if self.axis == k else k
                self.drag_points(*self.pointer)
            elif k in ('control_l','control_r'):
                self.drag_points(*self.pointer[:2], True)
            elif k=='escape':
                self.book.data = self.drag[0]
                self.points.clear()
                self.point = 0
                self.build()
            return 'break'
        if k == 'f11' or (k == 'escape' and self.full):
            self.full = not self.full
            self.attributes('-fullscreen', self.full)
        elif k == 'escape':
            self.stop()
        elif type(e.widget) is ttk.Entry and not (ctrl and k in ('s','e','n','o','z','y')):
            return
        elif ctrl and k in ('s','e','n','o','z','y'):
            if type(e.widget) is ttk.Entry:
                e.widget.event_generate('<Return>')
            self.focus_set()
            if k in ('s','e'):
                self.save(bool(shift), k=='e')
            elif k=='n':
                self.new()
            elif k=='o':
                self.open_file()
            else:
                self.undo(k=='y' or bool(shift))
        elif k=='space':
            self.play()
        elif k=='delete':
            self.remove()
        elif ctrl and self.mode=='Music':
            if k=='a':
                self.selection=set(range(len(self.notes)))
                self.draw()
            elif k=='c':
                if shift:
                    self.clip.pattern=deepcopy(self.lanes)
                    self.clip.bars=self.steps//16
                elif self.selection:
                    self.clip.notes=deepcopy([self.notes[i] for i in sorted(self.selection)])
                    self.step = max(n[0]+n[2] for n in self.clip.notes)%self.steps
                    self.draw()
                    self.status.set('Copied notes. Click the numbered ruler to set paste position.')
            elif k=='v' and shift and self.clip.pattern:
                self.add_pattern(self.clip.pattern)
            elif k=='v' and not shift and self.clip.notes:
                if max(n[0]+n[2] for n in self.clip.notes)-min(n[0] for n in self.clip.notes)>self.steps:
                    self.status.set('Increase pattern bars to fit these notes.')
                    return 'break'
                group=self.clip.paste(self.step,self.steps)
                if all(n in self.notes for n in group):
                    self.status.set('Notes already here. Click another ruler position or choose a different channel.')
                    return 'break'
                self.selection=set(range(len(self.notes), len(self.notes)+len(group)))
                self.edit(lambda: self.notes.extend(group))
                self.step = max(n[0]+n[2] for n in group)%self.steps
        return 'break'

    def stop(self):
        self.player.stop()
        self.preview = None
        self.transport.configure(text='Play')
        self.canvas.delete('cursor')
        self.status.set('Ready')

    def play(self, from_bar=False):
        try:
            if from_bar:
                self.stop()
            if self.player.active:
                self.player.toggle()
            else:
                if self.mode=='Effect':
                    source = io.BytesIO(au.wav(self.p))
                else:
                    self.playlist = [self.pattern] if from_bar or self.scope=='Pattern' else au.arrangement(self.p)
                    self.play_start = self.offset//16 if from_bar else 0
                    self.play_ends = np.cumsum([au.bars(self.p,n) for n in self.playlist])
                    samples = au.music(self.p, self.playlist)
                    samples = samples[round(self.play_start*au.RATE*240/self.p['bpm']):]
                    source = au.music_stream(samples)
                self.player.play(source, self.loop.get())
            self.transport.configure(text='Resume' if self.player.paused else 'Pause')
        except Exception as exc:
            messagebox.showerror('Playback failed', str(exc))

    def tick(self):
        self.timer = self.after(25, self.tick)
        if not self.player.active:
            return
        if not self.player.paused and not self.player.channel.get_busy():
            self.stop()
            return
        elapsed = self.player.elapsed()
        if self.preview:
            return
        if self.mode=='Music':
            pos = self.play_start + elapsed*self.p['bpm']/240
            index = min(int(np.searchsorted(self.play_ends,pos,side='right')),len(self.playlist)-1)
            name = self.playlist[index]
            local = pos-(self.play_ends[index-1] if index else 0)
            bar = min(int(local), au.bars(self.p,name)-1)
            if name != self.pattern:
                self.pattern = name
                self.offset = bar*16
                self.selection.clear()
                self.build()
                return
            if self.offset != bar*16:
                self.jump(bar+1)
            fraction = pos%1
        else:
            fraction = elapsed*1000/self.p['ms']
        self.status.set(f'{"Paused" if self.player.paused else "Playing"}    {elapsed:.2f} s')
        x = 56+fraction*self.w
        self.canvas.delete('cursor')
        self.canvas.create_line(x,0,x,self.h+30,fill=RED,width=2,tags='cursor')


if __name__ == '__main__':
    Studio().mainloop()
