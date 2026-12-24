# MusicEditor

MusicEditor is a standalone Python desktop tool for designing short sound effects and composing original four-channel chiptunes for retro games. The target is **16,000 bytes per exported game asset**, including file headers.

This desktop implementation follows the v0.3 [design conversation](https://chatgpt.com/c/6b2a69f3-bfc0-83eb-a76d-c4cab998425b). The game's JavaScript RSM player is still separate work.

Run `python main.py` from this folder after setup. Double-click `Laser/SHOOT.json` in the library to edit a laser sweep or `Music/Orbit.rsm` to try a four-channel loop. Space starts or pauses playback. Use Save as to keep the starter project intact.

## Choose an export format

| Purpose | Format | Size policy |
| --- | --- | --- |
| Short sound effect | WAV | Reject exports over 16,000 bytes |
| Pattern-based music | RSM | Reject exports over 16,000 bytes |
| Listening copy from either editor | MP3, 8–160 kbps | Ask for confirmation before saving an oversized listening copy |

Both editors show the duration, estimated file size and percentage of the budget as you edit. Check the final encoded size before accepting a game asset. Save an editable JSON project separately so you can revise the sound later.

## Design a sound effect

1. Choose pulse, triangle, sawtooth, sine or noise. Start with pulse for a clear buzz.
2. Drag points on the frequency curve or enter exact values in Hz. Use the frequency scale below the graph as a reference. Shape volume and pulse duty cycle over time.
3. Choose among four transition types between points. Keep oscillator phase continuous across transitions to avoid clicks from restarting the waveform.
4. Inspect the waveform preview and loop the effect. Adjust duration, WAV sample rate and bit depth to fit the budget.

For example, a 200 ms laser shot at 16 kHz, 8-bit mono uses 3,200 bytes of sample data plus the WAV header. A full second at those settings already uses the entire budget before the header.

The horizontal axis is in milliseconds. Use Time % to place the selected point within the effect. The first and last times stay fixed. Choose Linear, Constant, Exponential or Smooth for the segment leaving a point. The frequency axis is logarithmic. Duty affects pulse waves only. Effects support 1–30,000 ms. Frequencies near or above half the sample rate can produce aliasing.

## Compose a track

Set the tempo in BPM and select one of four configurable channels. Place notes on the piano roll with sixteenth-note snapping. Move, resize or delete notes, mute individual channels and audition a pattern before arranging the full track.

Each visible bar holds 16 sixteenth notes. Set **Pattern bars** or click **5 min** to expand the current pattern to the nearest whole bar at the current tempo. At 120 BPM this gives 150 individually editable bars. For a single continuous composition use arrangement `A` with pattern A selected. Repeats in an existing arrangement still apply. Use the horizontal scrollbar, arrows or Shift + wheel to change bars. **Play from bar** plays the current pattern from the visible bar to the end.

Set **Length (1/16)** for new notes. Use 1 for a sixteenth, 4 for a quarter, 8 for a half or 16 for a whole note. Click **Set selected** to apply that length to existing selected notes. Notes can cross bars and stop at the pattern end. Clicking a note previews up to 0.75 seconds with its channel settings.

Name and reuse patterns. A space separates entries and `*` sets the repeat count. The examples below assume one bar per pattern at 120 BPM.

| Arrangement | Duration | Example use |
| --- | --- | --- |
| `A*4 B*4 A*4 C*4` | 32 seconds | Short gameplay loop |
| `A*150` | 5 minutes | Space travel timing test |

RSM stores compressed synthesis instructions, including waveforms, notes, patterns and repetitions. Reusing patterns saves space. A varied five-minute composition still needs a size check. The game will need a compatible JavaScript player to synthesize RSM tracks.

Play a single pattern or the full arrangement. The red playback cursor follows pattern changes, holds its position while paused and returns to the start when looping.

Use the wheel to scroll pitches. Drag across empty cells to draw a long note. Copying sets the paste position after the selection. Click a number above the roll to choose another position. New patterns start empty. Add their names to the arrangement to include them in Song playback. Press Enter to apply text edits. The editor supports 30–300 BPM and up to 15 minutes per arrangement.

## Sound library

The resizable library sidebar groups files under `audioLib/`. Open JSON or RSM for editing and preview WAV or MP3 directly. Run `python examples.py` to regenerate missing starters. SpaceTravel repeats a ten-pattern sequence ten times.

| Collection | Sounds or tracks |
| --- | --- |
| Asteroid | `HIT`, `KILL`, `KILL_SPECIAL` |
| Player | `DEATH` |
| Laser | `SHOOT`, `LOW_AMMO` |
| Diodes | `YELLOW_ALERT` |
| Music | 30–60 second loops and a five-minute space travel track |

For example, save the laser effect as `audioLib/Laser/SHOOT.wav`.

## Effect editing shortcuts

The effect header shows the project name and file. Rename edits the name stored in JSON when you save. Save as and Export suggest that name for a new file. Existing files keep their names.

- Shift-click points on the same curve to toggle selection. Drag any selected point to move the group. A single click without dragging selects just that point.
- During a drag, press X for time only or Y for value only. Press the same key again to release the constraint. Esc cancels the drag.
- Hold Ctrl to snap the dragged point vertically to another point's value or horizontally to a time on another curve. Gold markers indicate time targets. Points cannot cross. Selecting an endpoint fixes the group's horizontal position.
- Delete removes selected interior points. Ctrl+Z undoes a group drag in one step.

Sample rate is the number of samples per second. Bits/sample sets the precision of each WAV sample. At 16,000 Hz, a 200 ms mono WAV uses 3,244 bytes at 8 bits or 6,444 bytes at 16 bits, including the header.

## Keyboard and mouse controls

| Control | Action |
| --- | --- |
| Ctrl+N / Ctrl+O | New project / Open |
| Ctrl+S / Ctrl+Shift+S | Save / Save as |
| Ctrl+E | Export |
| Space | Play or pause |
| Esc | Stop playback or exit fullscreen |
| F11 | Toggle fullscreen |
| Ctrl+Z | Undo |
| Ctrl+Y or Ctrl+Shift+Z | Redo |
| Shift+click | Toggle a note in the selection |
| Right-drag | Select notes touching the rectangle on the current channel. Hold Shift to add to the selection |
| Left-drag selected note body | Move the group together |
| Quick right-click | Delete one note |
| Ctrl+A | Select all notes on the current channel |
| Ctrl+C / Ctrl+V | Copy / paste selected notes |
| Ctrl+Shift+C / Ctrl+Shift+V | Copy a pattern / paste as a new pattern |
| Delete | Delete the selection |

Each editor has its own 100-step undo history. One drag counts as one action. Moving or pasting a group preserves relative note positions and durations.

## Windows setup

Use Python with Tkinter for the interface, NumPy for synthesis and Pygame for playback. MP3 support requires FFmpeg on the system path. From the application directory containing `main.py` and `requirements.txt`, run the following in PowerShell.

```powershell
py -m pip install -r requirements.txt
ffmpeg -version
py main.py
```

The Tkinter interface lives in `main.py`, synthesis and export in `audio.py`, and history, clipboard and playback state in `editor_state.py`. Run `python -m unittest discover -v` from the same directory. The interface test requires a desktop and uses simulated audio. MP3 encoding runs synchronously and may take a few seconds on long tracks.

## RSM1 player reference

The first four bytes are ASCII `RSM1`. The remaining bytes are a zlib-wrapped DEFLATE stream containing UTF-8 JSON with the same fields as a Music project. See `audioLib/Music/Orbit.json` for an example. This version defines a new format. Compatibility with earlier prototypes is unverified.

- Expand the whitespace-separated `order` tokens in sequence. A name without a repeat count plays once. The optional `bars` object maps pattern names to bar counts, defaulting to one. Each bar lasts 240/BPM seconds. Note positions are relative to the start of the entire pattern.
- Each entry in `channels` holds a waveform name, volume from 0 to 100 and a Boolean mute flag. Each named pattern contains four note lists in channel order.
- A note is `[start, pitch, length]`. Start is zero-based, pitch is MIDI 24–95, and length counts sixteenth notes. One sixteenth lasts 15/BPM seconds. For pitch p, use 440 × 2^((p − 69)/12) Hz.
- The reference mixer in `audio.music` uses mono 44,100 Hz, phase reset at note onset, 50% pulse duty, short linear edge fades, volume divided by 300 and clipping to ±1 after mixing. Muted channels contribute silence.
