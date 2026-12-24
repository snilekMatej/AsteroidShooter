# Asteroid Shooter

A retro-style first-person asteroid shooter written in JavaScript, HTML and CSS.

The game uses a custom pseudo-3D rendering system built on the HTML Canvas 2D API.

## Objective

Survive for as long as possible while travelling through an asteroid field. Avoid collisions, destroy asteroids, manage ammunition and achieve the highest possible score.

## Controls

Click **NAME**, type up to 12 printable ASCII characters and press Enter to save. Leave the field blank for `?ANONYM?`. Names are case-sensitive. The first launch for each name offers **TUTORIAL** or **IGNORE**. Both choices dismiss the offer for that name.

Select **TUTORIAL** anytime to practice in the cockpit. Steer, aim and destroy the three stationary targets in any order. Then fly into a brown asteroid and two gray ones. Training uses five hull points and its own ammo settings. Practice does not change saved achievements or your session best. Escape leaves practice early. After the final explosion, press Space to return.

### How browser profiles work

The browser provides `localStorage`, a collection of named strings that survives a page reload. Each pilot gets a separate key. For example, try this in the browser console on a local copy of the game. It uses a separate practice key.

```js
const name = "PILOT";
const key = "demo.player." + name;
const progress = { awards: [0, 3], seen: true };
localStorage.setItem(key, JSON.stringify(progress));
const restored = JSON.parse(localStorage.getItem(key));
console.log(restored.awards, restored.seen);
localStorage.removeItem(key);
```

Change the name and the lookup reads a different record. A missing key returns `null`. In [profiles.js](js/profiles.js), `select()` opens that record or creates an empty profile. It converts the award array to a Set so each achievement appears once. `save()` converts it back to an array before writing JSON and remembers the active name separately. In [main.js](js/main.js), `syncProfile()` points the menu at the selected player's awards and records.

These are local profiles. Anyone using the same browser and site can select a name. Clearing site data erases the records. Guest achievements survive R restarts and returns to the menu. They stay in memory until you change names or reload the page and never transfer to a named pilot. Guest flight stats stay local.

### Records and leaderboard

**Stats / Best** shows your personal high score, longest flight, most kills in a run, highest speed, longest stretches without firing and without an asteroid impact, and total games started. Each streak can start at launch or after the last shot or impact. Restarts count as new games. Tutorials are excluded.

**Reset High Score** clears just your local best after confirmation. At zero, the button changes to **Reset All**. Confirming clears the selected pilot's local records, achievements, game count and tutorial history. The name, shared leaderboard scores, other pilots and game preferences are preserved.

Run `npm start` with Node.js and open [the local game](http://127.0.0.1:8080/). The server accepts `HOST` and `PORT` environment variables. Players connecting to the same server share a leaderboard. For an internet-wide board, host one instance with persistent writable storage for `scores.json`. Static hosting alone displays **Local Top 100**.

The shared board receives the pilot name and personal best on death or when leaving the page during a flight. It stores one best per case-sensitive name for up to 1,000 names. Identical names share a slot. The reserved guest name `?ANONYM?` never appears on either board and sends no score or name to the server. Once full, existing pilots can still improve their records. Browse the top 100 in pages of ten. Outside the top 100, the gaps are points needed to match first and 100th place. Resetting a local score leaves historical shared scores intact.

This prototype trusts client scores, accepts every difficulty and permits unlimited hull and ammo. Use it with trusted players. Public competitive play needs verified identities and server-side scoring.

Spawn frequency scales with speed above the initial speed. Hard also adds one asteroid per active frame, so higher frame rates produce more asteroids. PIRATE starts four seconds after death if the flight reached 50,000 points or lasted at least five minutes. Otherwise it starts immediately.

On the main menu, press **C** for color, **D** for difficulty, **H** for health or **A** for ammo. **L** opens the leaderboard, **N** edits your name, **S** opens statistics and **K** opens settings. Hold **T** for three seconds to launch the tutorial. **M** toggles music and **F** toggles fullscreen on the main menu and in Settings.

Press **M** to toggle music during gameplay, the tutorial, pause or game over. If you assigned M to a gameplay action, use **Shift+M** for music. Sound effects keep their own volume.

Press **P** on the main menu to play. During a flight or tutorial, press **P** to pause gameplay and audio, then press it again to resume. While paused, press **Esc** to request a return to the menu. Click **Confirm** or select it with the arrows and press Enter to end the flight and save its records. **Cancel** or Esc keeps the flight paused. You can rebind Pause in **Keyboard Config**. If your old layout already uses P, Pause takes an unused default key instead. The menu shortcut stays P.

Open **Settings** to toggle fullscreen, turn **Music** on or off or adjust Music and Sound independently. Drag each slider or use Left and Right in 5% steps. Audio preferences are shared in this browser. Keyboard layouts are saved separately for each pilot, including guests. Pilots without a saved layout start with the previous browser-wide bindings.

In **Keyboard Config**, select an action and press its new key. Reusing an assigned key swaps the two actions. Escape cancels. Arrow keys always steer. The fire key also returns to the menu after death. Current controls appear under Settings on the main screen.

| Default key | Action |
|---|---|
| W / Up Arrow | Look up |
| S / Down Arrow | Look down |
| A / Left Arrow | Turn left |
| D / Right Arrow | Turn right |
| Space | Shoot |
| Hold Space | Automatic fire |
| R | Restart after death |

## Features

- Perspective projection
- Three-dimensional asteroid positions
- Random asteroid generation
- Dynamic difficulty
- Multiple asteroid health levels
- Limited and regenerating ammunition
- Laser and Asteroid explosion animations

## Running the game

You can open the game in browser hosted by GitHub at [github.io/AsteroidShooter/](https://snilekmatej.github.io/AsteroidShooter/).

Or open the project using a local HTTP server, such as the Live Server extension for Visual Studio Code.

Alternatively, run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in a web browser.

## Technologies

- HTML 5
- CSS
- JavaScript ES Modules
- Canvas 2D API

## ( Development status )

The game is currently under development.

## Starting a run

Choose difficulty, ammo capacity and hull health, then select **Start Game**.
Defaults are Normal, 10 rounds and 3 hull points. Finite magazines start
full and regenerate up to the selected capacity. None disables shooting.
Each asteroid that hits the ship explodes and deals its remaining HP in hull damage.
Unlimited health lets you practice without dying.

Choose a ship color to change the cockpit trim. Each green hull segment
represents one hit point. Red marks damage and grey marks unused capacity.
Unlimited health lights all ten segments.

The horizontal AMMO gauge shows one segment per round. Unlimited ammo
keeps it full and None leaves it empty. The green strips on both guns
show progress toward the next refill. The warning lamps stay unlit.

One second after a fatal hit, press R to restart or Space to return to the
menu. Both preserve the personal high score across reloads when browser storage is available.

## Tests

Run `npm test` with Node.js 16.20 or newer. No packages need to be installed.

### Death deceleration

Set `DEATH_STOP_SECONDS` in `js/config.js` to adjust the time from a fatal
collision to a complete stop at any speed. The default is 2 seconds. Zero
stops immediately. Flame timing and the one-second restart delay are independent.

Edit the MENU section of js/config.js to change choices and values.
The first choice for each setting is selected by default.

## Bitmap fonts

Both PNGs in `assets/fonts/` use white glyphs on transparency. Tint them with
the desired foreground color. Coordinates start at the upper left.

- `ascii_dos.png` holds 256 cells of 8 x 14 pixels in a 16 x 16 grid.
  For byte code n, use column n % 16 and row floor(n / 16).
  Extended characters use DOS byte indices, not Unicode code points.
- `digits_atlas.png` has one row of 10 x 15 pixel cells in order 0123456789
  followed by a colon. Each cell reserves the final column for spacing.

## Cockpit manual

Read each lower panel left to right, top row 1–6 then bottom row 7–C. A, B and C mean 10, 11 and 12. The top strip runs from 1 to D. Orange lights use DOS brown and yellow. Red lights mark warnings. Black means off.

After death, wait one second. Press **R** to restart or **Space** to return to the menu. Click a setting to cycle its value or use Up/Down to select and Left/Right to adjust. Enter or Space activates the selected control. Escape returns to the main menu.

Gold stars at the top mark achievements saved in this browser. Hover for a hint or click any achievement star to open the full list. The red **!** star clears achievements after confirmation. It leaves the score and settings alone. If browser storage is unavailable, progress lasts only for this page session.

### Lower left · weapons and flight

| ID | Color | Signal |
|---|---|---|
| 1 | Orange | First 0.2 s of each five-second recharge cycle, including launch |
| 2 | Orange | Ammo at capacity |
| 3 | Orange | Fewer than three rounds |
| 4 | Red | Weapons overheated until ammo returns. Ammo set to None disables heating |
| 5 | Orange | Kill confirmed for 0.5 s |
| 6 | Orange | Displayed speed increased, on for 0.5 s |
| 7 | Orange | No shots yet. On 0.5 s every second |
| 8 | Orange | An asteroid is in the firing line, even with no ammo |
| 9 | Red | The nearest target needs more shots than you have |
| A | Orange | Never overheated this run. On 0.6 s every 1.2 s |
| B | Orange | For five seconds after each kill, on 0.2 s every 0.4 s |
| C | Red | Steady while clear. On 0.07 s every 0.14 s if a visible impact is predicted within 0.6 s at current speed and heading. Dark after death |

### Lower right · ship and score

| ID | Color | Signal |
|---|---|---|
| 1 | Orange | Newly saved achievement. On 0.1 s every 0.2 s for two seconds |
| 2 | Orange | This run has beaten the session's displayed best score |
| 3 | Orange | Automatic fire. On 0.07 s every second after the first repeat |
| 4 | Orange | Unlimited hull |
| 5 | Orange | Unlimited ammo |
| 6 | Red | The served `config.js` file differs from the shipped file. Menu settings never trigger this. The check runs at page load over HTTPS or localhost and stays dark if verification fails. |
| 7 | Orange | Star under the sight and 0.3 s afterward. Otherwise on 0.05 s every 2.38 s from last sighting or launch |
| 8 | Orange | Steady unless asteroid rewards exceed flight points, then on 0.25 s every 0.5 s |
| 9 | Orange | Full hull |
| A | Orange | Zero hull stays lit. One HP flashes 0.05 s every 0.1 s. Otherwise below 25% flashes 0.15 s every 0.3 s, below 50% flashes 0.1 s every second. Dark when healthy |
| B | Orange | An asteroid supplied ammo in the last two seconds |
| C | Orange | This flight started with R |

### Top strip · current run

Red means earned in a previous run. Yellow means earned in this run. Locked achievements stay dark. Each new landmark briefly flashes C yellow before returning to its previous state. The menu collects achievements across runs.

| ID | Requirement |
|---|---|
| 1 / 2 / 3 | Reach 5,000 / 20,000 / 100,000 points |
| 4 / 5 | Destroy 10 / 50 asteroids |
| 6 / 7 | Survive 2 / 5 minutes |
| 8 | Survive 7 minutes on Hard |
| 9 | Go 60 continuous seconds without firing |
| A | Go 5 continuous minutes without an impact, even on unlimited hull |
| B | Destroy an asteroid that would hit you within 0.6 seconds on your current heading. The lower-left C warning must be blinking for that asteroid. Both halves of the blink count. |
| C | Find any 10 distinct sky landmarks in one run |
| D | Earn all 12 preceding lights in one run, including any previously saved achievements |

### Sky search

Hold the center of the sight within four native pixels of the same star for two uninterrupted seconds. Any star in a listed constellation counts. Lower-right 7 detects any star. Top C flashes yellow for a new constellation or red for a repeat for 0.7 seconds. After ten distinct finds in one run it stays yellow between flashes. The starting view faces Orion.

| Landmark | Example star |
|---|---|
| North Star / Ursa Minor | Polaris |
| Orion | Betelgeuse |
| Cassiopeia | Schedar |
| Hercules | Kornephoros |
| Perseus | Mirfak |
| Northern Cross / Cygnus | Deneb |
| Virgo | Spica |
| Lyra | Vega |
| Aquila | Altair |
| Leo | Regulus |
| Scorpius | Antares |
| Auriga | Capella |
| Canis Major | Sirius |
| Taurus | Aldebaran |
| Gemini | Pollux |
| Boötes | Arcturus |
| Big Dipper / Ursa Major | Dubhe |

The sky uses the [D3-Celestial star catalogue](https://github.com/ofrohn/d3-celestial/blob/master/data/stars.6.json) and [constellation boundaries](https://github.com/ofrohn/d3-celestial/blob/master/data/constellations.bounds.json). Config.SKY_TARGETS identifies each group by its example star. The member indices in js/landmarks.js refer to js/starCatalog.js.
