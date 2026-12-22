# Asteroid Shooter

A retro-style first-person asteroid shooter written in JavaScript, HTML and CSS.

The game uses a custom pseudo-3D rendering system built on the HTML Canvas 2D API.

## Objective

Survive for as long as possible while travelling through an asteroid field. Avoid collisions, destroy asteroids, manage ammunition and achieve the highest possible score.

## Controls

| Key | Action |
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
menu. Both preserve the session high score until the page reloads.

## Tests

Run `npm test` with Node.js 16.20 or newer. No packages need to be installed.

### Death deceleration

The starting menu controls how fast the ship slows after a fatal collision.
Slow, Normal and Fast reduce speed by 75, 150 and 300 units per second.
Off keeps the ship coasting. All four settings allow restart or menu access
after the same one-second delay.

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

After death, wait one second. Press **R** to restart or **Space** to return to the menu. The right-hand menu checklist remembers achievements in this browser. **Reset achievements** clears that list after confirmation. It leaves the score and settings alone. If browser storage is unavailable, progress lasts only for this page session.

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
| B | Stay at exactly one hull for 5 continuous minutes. Starting at one counts |
| C | Find any 10 distinct sky landmarks in one run |
| D | Earn all 12 preceding lights in one run, including any previously saved achievements |

### Sky search

Hold the center of the sight within four native pixels of the same star for two uninterrupted seconds. Lower-right 7 helps you aim at any star. Top C lights for 0.7 seconds for each new landmark and stays on from the tenth onward. Repeated sightings do not count. The starting view faces Orion.

| Landmark | Aim at |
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

The sky uses the [D3-Celestial star catalogue](https://github.com/ofrohn/d3-celestial/blob/master/data/stars.6.json). Landmark IDs in Config.SKY_TARGETS follow the table order and refer to zero-based entries in js/starCatalog.js.
