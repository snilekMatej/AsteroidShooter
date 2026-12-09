
# Architecture

[Home](../README.md) |
[Gameplay](GAMEPLAY.md) |
[Mathematics](MATHEMATICS.md)

---

## Contents

- [Architecture](#architecture)
  - [Contents](#contents)
  - [Overview](#overview)
  - [Project structure](#project-structure)
  - [Modules](#modules)
    - [Main](#main)
    - [Configuration](#configuration)
    - [Game](#game)
    - [Renderer](#renderer)
    - [Input](#input)
    - [Asteroid](#asteroid)
    - [Mathematics](#mathematics)
  - [Initialization](#initialization)
  - [Game loop](#game-loop)
    - [Update](#update)
    - [Rendering](#rendering)
  - [Game state](#game-state)
    - [State transitions](#state-transitions)
  - [Rendering pipeline](#rendering-pipeline)
  - [Coordinate system](#coordinate-system)
    - [World coordinates](#world-coordinates)
    - [Screen coordinates](#screen-coordinates)
  - [Time management](#time-management)

---

## Overview

The game is written in JavaScript using
HTML and CSS for the web interface.

The rendering system uses the HTML Canvas 2D API
to simulate a 3D environment.

The project does not depend on external libraries,
frameworks or game engines.

The source code is divided into independent modules,
each responsible for a specific part of the game.

## Project structure

```text
Project/
│
├── index.html
├── style.css
├── README.md
│
├── js/
│   ├── main.js
│   ├── config.js
│   ├── game.js
│   ├── renderer.js
│   ├── input.js
│   ├── asteroid.js
│   └── math.js
│
├── assets/
│
└── docs/
    ├── GAMEPLAY.md
    ├── ARCHITECTURE.md
    └── MATHEMATICS.md
```

| File | Responsibility |
| --- | --- |
| `index.html` | Web page structure and canvas |
| `style.css` | Page appearance and layout |
| `main.js` | Initialization and game loop |
| `config.js` | Game configuration |
| `game.js` | Gameplay logic and game state |
| `renderer.js` | Drawing and display management |
| `input.js` | Keyboard input management |
| `asteroid.js` | Asteroid representation and generation |
| `math.js` | Mathematical utility functions |
| `assets/` | Game resources |
| `docs/` | Project documentation |

## Modules

### Main

Source: [main.js](../js/main.js)

The main module is the entry point of the application.

Responsibilities:

- Initialize the renderer.
- Initialize the game.
- Calculate the elapsed time between frames.
- Execute the game loop.
- Request the next animation frame.

The main module connects the individual systems
without implementing the gameplay itself.

### Configuration

Source: [config.js](../js/config.js)

The configuration module contains constants used
throughout the game.

These constants define:

- Logical screen resolution and display scale.
- World dimensions.
- Asteroid generation and properties.
- Player speed and rotation speed.
- Collision boundaries.
- Ammunition and shooting intervals.
- Difficulty progression.
- Score calculation.
- Animation properties.

### Game

Source: [game.js](../js/game.js)

The Game class is the central component responsible
for managing gameplay and coordinating other systems.

It maintains the current game state and controls
the behavior of the game.

Responsibilities:

| System | Responsibility |
| --- | --- |
| Movement | Update the direction of movement |
| Spawning | Generate new asteroids |
| Asteroids | Update positions and detect collisions |
| Combat | Handle shooting and target selection |
| Ammunition | Manage consumption and regeneration |
| Difficulty | Update the player's speed |
| Scoring | Calculate and store points |
| Rendering | Coordinate the drawing of game objects |
| Restart | Restore the initial game state |

The Game class uses the Renderer class to draw
objects instead of directly accessing the Canvas API.

For gameplay rules, see [Gameplay](GAMEPLAY.md).

### Renderer

Source: [renderer.js](../js/renderer.js)

The Renderer class provides an interface between
the game and the HTML Canvas 2D API.

Its purpose is to simplify drawing operations and
separate rendering instructions from gameplay logic.

Supported drawing operations include:

| Operation | Purpose |
| --- | --- |
| Clear | Clear the screen |
| Rectangle | Draw rectangular shapes |
| Circle | Draw circular shapes |
| Line | Draw lines |
| Polygon | Draw filled polygons |
| Text | Display text |

The renderer uses a fixed logical resolution.

The displayed canvas can be enlarged without
changing the logical coordinate system used
by the game.

<!-- IMAGE: Logical resolution and display scaling -->

### Input

Source: [input.js](../js/input.js)

The Input class manages keyboard input using
browser keyboard events.

It distinguishes between two types of input:

| Input type | Description |
| --- | --- |
| Key down | A key is currently being held |
| Key pressed | A key has been pressed during the current frame |

This distinction allows the game to handle continuous
actions and single actions independently.

Temporary key-press states are cleared at the
end of each frame.

Input states are also cleared when the browser
window loses focus.

### Asteroid

Source: [asteroid.js](../js/asteroid.js)

The Asteroid class represents an individual
asteroid in the game world.

Each asteroid stores its own position, health
and explosion state.

| Property | Description |
| --- | --- |
| X | Forward position |
| Y | Horizontal position |
| Z | Vertical position |
| Health | Current remaining health |
| Initial health | Health assigned during generation |
| Explosion timer | Time used to control explosion frames |

### Mathematics

Source: [math.js](../js/math.js)

The mathematics module contains reusable
mathematical utility functions.

| Function | Purpose |
| --- | --- |
| `randomInt()` | Generate a random integer |
| `randomFloat()` | Generate a random decimal number |
| `project()` | Project a 3D position onto the screen |
| `rotateXY()` | Rotate a position horizontally |
| `rotateXZ()` | Rotate a position vertically |
| `lerp()` | Calculate linear interpolation |

These functions are used for object generation,
perspective projection, movement and animations.

For mathematical explanations and derivations,
see [Mathematics](MATHEMATICS.md).

---

## Initialization

The application starts when the browser loads
the HTML document and its JavaScript entry module.

The main module initializes the renderer and
creates an instance of the Game class.

The Game class initializes its input system
and prepares the initial game state.

## Game loop

The game loop is responsible for repeatedly
updating and rendering the game.

It uses the browser's `requestAnimationFrame()`
function to schedule individual frames.

Each frame consists of four main operations:

1. Calculate delta time.
2. Update the game state.
3. Render the game.
4. Clear temporary input states.

### Update

The update stage modifies the game state.

While the player is alive, the game processes
movement, difficulty, ammunition, shooting,
asteroids, spawning and scoring.

### Rendering

The rendering stage displays the current
game state on the canvas.

It draws the environment, asteroids, animations,
crosshair and heads-up display.

If the player is no longer alive, a game-over
message is displayed.

## Game state

The Game class stores the information required
to represent the current state of the game.

| State | Description |
| --- | --- |
| Alive | Whether the player is alive |
| Asteroids | Collection of active asteroids |
| Speed | Current forward speed |
| Ammunition | Available ammunition |
| Elapsed time | Duration of the current game |
| Score | Current accumulated score |
| High score | Highest score of the current session |
| Destroyed asteroids | Number of destroyed asteroids |
| Timers | Timing of spawning, shooting and animations |

### State transitions

The game distinguishes between an active game
and a game-over state.

When the game ends, normal gameplay updates stop.

Restarting restores the initial game state while
preserving the session high score.

## Rendering pipeline

The rendering system transforms three-dimensional
world positions into two-dimensional screen positions.

Asteroids are rendered from the farthest to
the nearest. This ensures that closer asteroids
are drawn in front of more distant asteroids.
Also known as `Painter's algorithm`. No 3D
rendering engine or a depth buffer are used.

For more information, see
[Perspective projection](MATHEMATICS.md#perspective-projection).

## Coordinate system

The game uses two coordinate systems.

### World coordinates

World coordinates represent the three-dimensional
positions of objects relative to the player.

| Axis | Direction |
| --- | --- |
| X | Forward |
| Y | Horizontal |
| Z | Vertical |

The player remains at the origin of the
coordinate system.

Forward movement is simulated by moving asteroids
towards the player.

Changes in the player's direction are simulated
by rotating asteroid positions around the origin.

<!-- IMAGE: Three-dimensional world coordinate system -->

### Screen coordinates

Screen coordinates represent two-dimensional
positions on the canvas.

| Axis | Direction |
| --- | --- |
| X | Right |
| Y | Down |

These coordinates represent window visible on
the screen.

The screen origin is located in the upper-left
corner of the canvas.

<!-- IMAGE: Two-dimensional screen coordinate system -->

The conversion between world coordinates and
screen coordinates is performed by the
perspective projection function.

See [Coordinate system](MATHEMATICS.md#coordinate-system)
for a more detailed explanation.

## Time management

The game uses delta time to make gameplay
approximately independent of the frame rate.

Delta time represents the elapsed time between
two consecutive frames, measured in seconds.

Movement, acceleration, ammunition regeneration
and animation timing use delta time.

Delta time is limited to prevent excessively large
updates after interruptions or significant delays.

---

[Return to top](#architecture) |
[Home](../README.md) |
[Gameplay](GAMEPLAY.md) |
[Mathematics](MATHEMATICS.md)