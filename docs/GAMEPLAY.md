# Gameplay

[Home](../README.md) |
[Architecture](ARCHITECTURE.md) |
[Mathematics](MATHEMATICS.md)

---

## Contents

- [Gameplay](#gameplay)
  - [Contents](#contents)
  - [Objective](#objective)
  - [Player movement](#player-movement)
  - [Asteroids](#asteroids)
    - [Generation](#generation)
    - [Health](#health)
    - [Collisions](#collisions)
  - [Combat](#combat)
    - [Shooting](#shooting)
    - [Ammunition](#ammunition)
    - [Ammunition regeneration](#ammunition-regeneration)
  - [Scoring](#scoring)
    - [Survival score](#survival-score)
    - [Asteroid rewards](#asteroid-rewards)
    - [High score](#high-score)
  - [Difficulty](#difficulty)
    - [Easy difficulty](#easy-difficulty)
    - [Hard difficulty](#hard-difficulty)
  - [Game over](#game-over)

---

## Objective

The player travels through an asteroid field at an
increasing speed.

The objective is to survive for as long as possible,
avoid collisions, destroy asteroids and achieve the
highest possible score.

<!-- IMAGE: Screenshot of the game during gameplay -->

## Player movement

The player continuously moves forward.

The speed increases over time according to the
selected difficulty.

The direction of movement can be changed using
the movement [controls](README.md#controls).

<!-- IMAGE: Illustration of player movement and rotation -->

For more information about the implementation,
see [Movement mathematics](MATHEMATICS.md#movement).

## Asteroids

Asteroids are randomly generated in front of the player.

As the player moves forward, asteroids appear closer
and increase in apparent size.

### Generation

At the beginning of the game, an initial group of
asteroids is generated.

Additional asteroids are generated at random intervals
throughout the game at the furthest points from the player.

### Health

Each asteroid has an initial health value between 1 and 3.

Every successful hit reduces the asteroid's health by one.

When its health reaches zero, the asteroid is destroyed
and an explosion animation is played.

<!-- IMAGE: Comparison of asteroid health levels -->

### Collisions

The player must avoid asteroids approaching their
field of view.

If an asteroid reaches the collision boundary before
being destroied while visible to the player, the game ends.

For implementation details, see
[Collision detection](MATHEMATICS.md#collision-detection).

## Combat

The player can destroy asteroids by shooting at them.

The crosshair located at the center of the screen
indicates the direction of fire.

If multiple asteroids are in the firing path, the
closest asteroid is hit.

<!-- IMAGE: Illustration of target selection -->

### Shooting

| Mode | Description |
| --- | --- |
| Manual | One shot per key press |
| Automatic | Repeated shots while holding Space |

Automatic fire has an interval of 0.2 seconds
between shots.

Manual fire is not restricted by this interval.

Every shot consumes one unit of ammunition,
even if it doen't hit an asteroid.

### Ammunition

Ammunition is a limited amount of currently available
shots.

| Property | Value |
| --- | ---: |
| Initial ammunition | 10 |
| Maximum ammunition | 10 |
| Cost per shot | 1 |

The player cannot shoot without ammunition.

Destroying an asteroid with an initial health of 3
may also reward the player with additional ammunition
at the cost of a reduced score reward.

### Ammunition regeneration

Ammunition is regenerated every 5 seconds.

Player is then awarded with 2 ammunition.

## Scoring

The total score consists of two components:

- Survival score
- Asteroid destruction rewards

### Survival score

The player continuously receives points while alive.

The number of points awarded per second increases
with the player's speed.

### Asteroid rewards

Destroying an asteroid awards a random number of
points depending on its initial health.

| Initial HP | Min score | Max score |
| --- | ---: | ---: |
| 1 HP | 250 | 700 |
| 2 HP | 650 | 1100 |
| 3 HP | 1000 | 1550 |

Destroying a 3 HP asteroid may award one additional
unit of ammunition, if its amount isn't at maximum.

If ammunition is awarded, the score reward is reduced
by a random value between 300 and 500 points.

### High score

The highest achieved score is stored during the
current game session.

Restarting the game does not reset the high score.
However refreshing the page currently resets it.

## Difficulty

The game becomes progressively more difficult
as the player's forward speed increases.

There are two difficulty configurations.

### Easy difficulty

The player's speed gradually approaches a predefined
maximum value.

Acceleration decreases over time after reaching
its peak, eventually approaching zero.

<!-- IMAGE: Easy difficulty speed and acceleration graphs -->

### Hard difficulty

The player's speed is not limited.

Acceleration gradually increases, reaches a peak
and eventually approaches a constant positive value.

As a result, the player's speed continues to increase
approximately linearly during extended gameplay.

<!-- IMAGE: Hard difficulty speed and acceleration graphs -->

For the mathematical description of both difficulty
functions, see
[Difficulty progression](MATHEMATICS.md#difficulty-progression).

## Game over

The game ends when the player collides with an asteroid.

Pressing R at this point restarts the game,
resetting the current score, speed, ammunition
and asteroid field.

The session high score is preserved.

---

[Return to top](#gameplay) |
[Home](../README.md) |
[Architecture](ARCHITECTURE.md) |
[Mathematics](MATHEMATICS.md)