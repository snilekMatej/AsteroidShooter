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
