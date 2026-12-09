
# Mathematics

[Home](../README.md) |
[Gameplay](GAMEPLAY.md) |
[Architecture](ARCHITECTURE.md)

---

## Contents

- [Mathematics](#mathematics)
  - [Contents](#contents)
  - [Introduction](#introduction)
  - [Notation](#notation)
  - [Coordinate system](#coordinate-system)
    - [World coordinates](#world-coordinates)
    - [Screen coordinates](#screen-coordinates)
  - [Perspective projection](#perspective-projection)
    - [Projection scale](#projection-scale)
    - [Screen position](#screen-position)
    - [Projected size](#projected-size)
  - [Movement](#movement)
    - [Forward movement](#forward-movement)
    - [Horizontal rotation](#horizontal-rotation)
    - [Vertical rotation](#vertical-rotation)
    - [Rotation properties](#rotation-properties)
  - [Collision detection](#collision-detection)
  - [Shooting](#shooting)
    - [Hit detection](#hit-detection)
    - [Target selection](#target-selection)
  - [Linear interpolation](#linear-interpolation)
    - [Laser animation](#laser-animation)
    - [Laser geometry](#laser-geometry)
  - [Difficulty progression](#difficulty-progression)
    - [Acceleration function](#acceleration-function)
    - [Limited speed](#limited-speed)
    - [Unlimited speed](#unlimited-speed)
    - [Numerical implementation](#numerical-implementation)
  - [Score calculation](#score-calculation)
    - [Survival score](#survival-score)
    - [Asteroid destruction rewards](#asteroid-destruction-rewards)
    - [Ammunition reward](#ammunition-reward)
  - [Random number generation](#random-number-generation)
    - [Random decimal number](#random-decimal-number)
    - [Random integer](#random-integer)
    - [Weighted random selection](#weighted-random-selection)
  - [Time management](#time-management)
    - [Timer accumulation](#timer-accumulation)

---

## Introduction

The game simulates a three-dimensional environment
using a two-dimensional rendering system.

Instead of using a 3D engine, the game calculates
object positions, perspective, movement, rotation
and interactions directly using mathematical functions.

Most of the reusable mathematical functions are
implemented in [math.js](../js/math.js).

## Notation

The following notation is used throughout this document.

| Symbol | Meaning |
| --- | --- |
| $x,y,z$ | World coordinates |
| $u,v$ | Screen coordinates |
| $W,H$ | Logical screen width and height |
| $f$ | Focal length |
| $s$ | Projection scale |
| $r$ | Asteroid radius |
| $\theta$ | Rotation angle |
| $\omega$ | Angular velocity |
| $V$ | Player speed |
| $a$ | Acceleration |
| $t$ | Elapsed time |
| $\Delta t$ | Delta time |
| $T$ | Time of peak acceleration |

Angles are measured in radians.

Time is measured in seconds.

World distances are expressed in arbitrary game units,
while screen distances are expressed in logical pixels.

---

## Coordinate system

### World coordinates

Every asteroid is represented by a position
in three-dimensional space.

$$
P = (x,y,z)
$$

The individual axes represent:

| Axis | Direction |
| --- | --- |
| $x$ | Forward |
| $y$ | Horizontal |
| $z$ | Vertical |

The player is located at the origin:

$$
O = (0,0,0)
$$

Positive values of $x$ represent positions
in front of the player.

Positive values of $y$ represent positions
to the right of the player.

Positive values of $z$ represent positions
above the player.

<!-- IMAGE: World coordinate system -->

### Screen coordinates

The canvas uses a two-dimensional coordinate system.

$$
Q = (u,v)
$$

The screen origin is located in the upper-left corner.

Positive values of $u$ extend to the right,
while positive values of $v$ extend downwards.

The center of the screen is:

$$
C = \left(\frac{W}{2},\frac{H}{2}\right)
$$

<!-- IMAGE: Screen coordinate system -->

---

## Perspective projection

Perspective projection transforms a three-dimensional
world position into a two-dimensional screen position.

Objects that are farther away appear smaller,
while objects that are closer appear larger.

The projection is based on the principle
of similar triangles.

<!-- IMAGE: Perspective projection using similar triangles -->

### Projection scale

Let $f$ be the focal length and $x$ be the
forward distance of an object.

Using similar triangles:

$$
\frac{y'}{y} = \frac{f}{x}
$$

The projection scale is therefore:

$$
\boxed{s = \frac{f}{x}}
$$

This scale is used to calculate both the screen
position and the apparent size of an object.

The projection is only valid for objects
in front of the player, where $x > 0$.

As $x$ approaches zero, the projection scale
increases without a finite limit.

$$
\lim_{x\to0^+}\frac{f}{x}=\infty
$$

As the distance increases, the projection scale
approaches zero.

$$
\lim_{x\to\infty}\frac{f}{x}=0
$$

### Screen position

The horizontal screen position is calculated as:

$$
u = \frac{W}{2} + ys
$$

The vertical screen position is calculated as:

$$
v = \frac{H}{2} - zs
$$

The vertical component is subtracted because
the vertical screen axis points downwards,
while the vertical world axis points upwards.

Substituting the projection scale gives:

$$
\boxed{
\begin{aligned}
u &= \frac{W}{2}+\frac{fy}{x}\\
v &= \frac{H}{2}-\frac{fz}{x}
\end{aligned}
}
$$

### Projected size

Let $r$ be the radius of an asteroid
in world coordinates.

Its projected radius is:

$$
\boxed{r_p = rs = \frac{rf}{x}}
$$

The projected diameter is:

$$
d_p = \frac{2rf}{x}
$$

For example, using a focal length of 200
and an asteroid radius of 25:

| Distance | Scale | Projected radius |
| ---: | ---: | ---: |
| 1000 | 0.2 | 5 px |
| 500 | 0.4 | 10 px |
| 250 | 0.8 | 20 px |
| 100 | 2 | 50 px |
| 50 | 4 | 100 px |

Halving the distance doubles the projected size.

This is an approximation that represents
asteroids as circular projected objects.

Implementation: `project()` in [math.js](../js/math.js).

---

## Movement

The player remains at the origin of the
coordinate system.

Instead of moving the player through the world,
the game moves and rotates the world relative
to the player.

### Forward movement

Let $V$ be the current forward speed
and $\Delta t$ be the elapsed time between frames.

The distance travelled during one frame is:

$$
d = V\Delta t
$$

The forward position of every asteroid is updated:

$$
\boxed{x' = x - V\Delta t}
$$

The horizontal and vertical coordinates
remain unchanged during forward movement.

$$
\begin{aligned}
x' &= x-V\Delta t\\
y' &= y\\
z' &= z
\end{aligned}
$$

This creates the appearance of the player
travelling forward through the asteroid field.

<!-- IMAGE: Relative forward movement -->

### Horizontal rotation

Horizontal rotation changes the player's
direction within the XY plane.

The rotation angle is calculated using
angular velocity:

$$
\theta = \omega\Delta t
$$

The world rotates in the opposite direction
to the player's rotation.

The coordinate transformation is:

$$
\boxed{
\begin{aligned}
x' &= x\cos\theta+y\sin\theta\\
y' &= -x\sin\theta+y\cos\theta\\
z' &= z
\end{aligned}
}
$$

The corresponding rotation matrix is:

$$
R_h(\theta)=
\begin{bmatrix}
\cos\theta & \sin\theta & 0\\
-\sin\theta & \cos\theta & 0\\
0 & 0 & 1
\end{bmatrix}
$$

The transformed position is:

$$
P' = R_h(\theta)P
$$

<!-- IMAGE: Horizontal rotation in the XY plane -->

Implementation: `rotateXY()` in [math.js](../js/math.js).

### Vertical rotation

Vertical rotation works the same but changes the
player's direction within the XZ plane.

The coordinate transformation is:

$$
\boxed{
\begin{aligned}
x' &= x\cos\theta+z\sin\theta\\
y' &= y\\
z' &= -x\sin\theta+z\cos\theta
\end{aligned}
}
$$

The corresponding rotation matrix is:

$$
R_v(\theta)=
\begin{bmatrix}
\cos\theta & 0 & \sin\theta\\
0 & 1 & 0\\
-\sin\theta & 0 & \cos\theta
\end{bmatrix}
$$

<!-- IMAGE: Vertical rotation in the XZ plane -->

Implementation: `rotateXZ()` in [math.js](../js/math.js).

### Rotation properties

Rotation preserves the distance between
an object and the origin.

$$
x'^2+y'^2+z'^2=x^2+y^2+z^2
$$

Therefore, rotation changes the direction
of an object without changing its distance
from the player.

When horizontal and vertical rotations are
applied during the same frame:

$$
P'=R_v(\theta_v)R_h(\theta_h)P
$$

The order of these operations matters because
three-dimensional rotations are generally
not commutative.

$$
R_vR_h\neq R_hR_v
$$

---

## Collision detection

Collision detection uses a simplified
screen-based approach.

An asteroid can cause a collision when
it reaches the collision boundary.

Let $c$ be the collision depth.

The depth condition is:

$$
x\leq c
$$

The game then determines whether the asteroid
is visible on the screen.

Let $(u,v)$ be the projected position
and $r_p$ be the projected radius.

The visibility conditions are:

$$
\begin{aligned}
u+r_p &\geq 0\\
u-r_p &\leq W\\
v+r_p &\geq 0\\
v-r_p &\leq H
\end{aligned}
$$

All four conditions must be satisfied.

Objects behind the player are not considered visible.

If a living asteroid reaches the collision
boundary while visible, the game ends.

Otherwise, the asteroid is removed.

<!-- IMAGE: Collision boundary and screen visibility -->

This method uses the projected bounding rectangle
of an asteroid rather than exact three-dimensional
collision geometry.

It is computationally simple but does not represent
a physically accurate collision between objects.

Implementation: visibility and asteroid handling
in [game.js](../js/game.js).

---

## Shooting

The player fires along the positive X axis.

The firing direction can be represented as:

$$
D=(1,0,0)
$$

The firing path starts at the player origin.

$$
L(\lambda)=(\lambda,0,0)
$$

Where:

$$
\lambda\geq0
$$

### Hit detection

Let an asteroid have position:

$$
P=(x,y,z)
$$

The perpendicular distance between its center
and the firing axis is:

$$
d=\sqrt{y^2+z^2}
$$

The asteroid intersects the firing path if:

$$
d\leq r
$$

Squaring both sides gives:

$$
\boxed{y^2+z^2\leq r^2}
$$

This form avoids calculating a square root.

Only living asteroids in front of the
collision boundary are considered valid targets.

<!-- IMAGE: Distance between asteroid and firing axis -->

### Target selection

Multiple asteroids may intersect the firing path.

The game selects the eligible asteroid with
the smallest forward coordinate.

$$
x_{\text{target}}=\min_{i\in A}(x_i)
$$

Where $A$ is the set of eligible asteroids
intersecting the firing path.

If the set is empty, the shot misses.

This selects the closest asteroid center
along the forward axis, rather than calculating
the exact ray intersection with its surface.

Implementation: shooting logic in [game.js](../js/game.js).

---

## Linear interpolation

Linear interpolation calculates an intermediate
value between two known values.

Let $a$ be the initial value,
$b$ be the final value and $q$ be
the interpolation parameter.

$$
\boxed{\operatorname{lerp}(a,b,q)=a+(b-a)q}
$$

For interpolation between the endpoints:

$$
0\leq q\leq1
$$

| Parameter | Result |
| ---: | --- |
| $q=0$ | $a$ |
| $q=0.25$ | $0.75a+0.25b$ |
| $q=0.5$ | $(a+b)/2$ |
| $q=0.75$ | $0.25a+0.75b$ |
| $q=1$ | $b$ |

### Laser animation

Linear interpolation is used to calculate
intermediate laser positions and widths.

Let the laser start at:

$$
A=(u_1,v_1)
$$

And end at:

$$
B=(u_2,v_2)
$$

An intermediate position is:

$$
\begin{aligned}
u(q)&=u_1+(u_2-u_1)q\\
v(q)&=v_1+(v_2-v_1)q
\end{aligned}
$$

The laser width can be interpolated in
the same way:

$$
w(q)=w_1+(w_2-w_1)q
$$

This allows the laser to become narrower
towards its endpoint.

### Laser geometry

The direction vector of the laser is:

$$
D=(u_2-u_1,v_2-v_1)
$$

Its length is:

$$
|D|=\sqrt{D_u^2+D_v^2}
$$

A perpendicular unit vector is:

$$
N=\frac{1}{|D|}(-D_v,D_u)
$$

For a nonzero laser length, this vector
can be used to calculate the edges of the laser.

The four vertices of the laser polygon are:

$$
\begin{aligned}
P_1 &= A+\frac{w_1}{2}N\\
P_2 &= B+\frac{w_2}{2}N\\
P_3 &= B-\frac{w_2}{2}N\\
P_4 &= A-\frac{w_1}{2}N
\end{aligned}
$$

Connecting these vertices creates a tapered
quadrilateral representing the laser beam.

<!-- IMAGE: Laser polygon geometry -->

Implementation: `lerp()` in [math.js](../js/math.js)
and laser rendering in [game.js](../js/game.js).

---

## Difficulty progression

The difficulty of the game increases
with the player's forward speed.

Instead of using constant acceleration,
the game uses a continuous acceleration function.

The purpose of this function is to provide:

- Slow acceleration at the beginning.
- Increasing acceleration during gameplay.
- A defined acceleration peak.
- Gradually decreasing acceleration after the peak.

### Acceleration function

Let $t$ be the elapsed gameplay time
and $T$ be the desired time of peak acceleration.

Define normalized time:

$$
\tau=\frac{t}{T}
$$

The normalized acceleration curve is:

$$
\boxed{g(\tau)=\tau^4e^{4(1-\tau)}}
$$

For nonnegative time, the function satisfies:

$$
g(0)=0
$$

$$
g(1)=1
$$

$$
\lim_{\tau\to\infty}g(\tau)=0
$$

To determine the position of its maximum,
differentiate the function:

$$
\begin{aligned}
g'(\tau)
&=4\tau^3e^{4(1-\tau)}
-4\tau^4e^{4(1-\tau)}\\
&=4\tau^3e^{4(1-\tau)}(1-\tau)
\end{aligned}
$$

For positive values of $\tau$:

$$
\begin{aligned}
g'(\tau)&>0 &&\text{for }0<\tau<1\\
g'(\tau)&=0 &&\text{for }\tau=1\\
g'(\tau)&<0 &&\text{for }\tau>1
\end{aligned}
$$

Therefore, the maximum occurs at:

$$
\tau=1
$$

Which corresponds to:

$$
\boxed{t=T}
$$

<!-- IMAGE: Normalized acceleration function -->

### Limited speed

In the limited-speed configuration,
the player's speed approaches a predefined
maximum value.

Let:

- $V_0$ be the initial speed.
- $V_{\max}$ be the maximum speed.
- $A$ be the peak acceleration.

The acceleration is:

$$
a(t)=A\,g\left(\frac{t}{T}\right)
$$

Speed is the integral of acceleration:

$$
V(t)=V_0+\int_0^t a(u)\,du
$$

To make the speed approach the desired limit,
the total accumulated acceleration must satisfy:

$$
\int_0^\infty a(t)\,dt=V_{\max}-V_0
$$

Substituting the acceleration function:

$$
AT\int_0^\infty \tau^4e^{4(1-\tau)}\,d\tau
=V_{\max}-V_0
$$

Using the integral identity:

$$
\int_0^\infty x^ne^{-kx}\,dx
=\frac{n!}{k^{n+1}}
$$

We obtain:

$$
\begin{aligned}
\int_0^\infty g(\tau)\,d\tau
&=e^4\int_0^\infty \tau^4e^{-4\tau}\,d\tau\\
&=\frac{24e^4}{1024}
\end{aligned}
$$

Therefore, the peak acceleration is:

$$
\boxed{
A=\frac{1024(V_{\max}-V_0)}{24Te^4}
}
$$

The resulting acceleration function is:

$$
\boxed{
a(t)=
\frac{1024(V_{\max}-V_0)}{24Te^4}
\left(\frac{t}{T}\right)^4
e^{4(1-t/T)}
}
$$

In the continuous mathematical model:

$$
\lim_{t\to\infty}V(t)=V_{\max}
$$

The speed approaches its maximum value
asymptotically.

<!-- IMAGE: Limited acceleration and speed graphs -->

### Unlimited speed

In the unlimited-speed configuration,
the speed continues increasing indefinitely.

An additional function is used to introduce
a permanent acceleration component.

Define:

$$
u=\min\left(\frac{t}{T},1\right)
$$

The additional acceleration component
is based on the smoothstep function:

$$
\boxed{h(u)=3u^2-2u^3}
$$

This function satisfies:

$$
h(0)=0
$$

$$
h(1)=1
$$

Its derivative is:

$$
h'(u)=6u(1-u)
$$

The derivative is zero at both endpoints,
providing a smooth transition.

Let $A_{\max}$ be the desired peak acceleration.

The total acceleration is:

$$
\boxed{
a(t)=(A_{\max}-1)
g\left(\frac{t}{T}\right)+h(u)
}
$$

At the desired peak time:

$$
a(T)=(A_{\max}-1)+1=A_{\max}
$$

As time approaches infinity:

$$
\lim_{t\to\infty}a(t)=1
$$

Therefore, the speed eventually increases
approximately linearly with time.

$$
V(t)\sim t
$$

And the speed has no finite upper limit:

$$
\lim_{t\to\infty}V(t)=\infty
$$

<!-- IMAGE: Unlimited acceleration and speed graphs -->

### Numerical implementation

The game does not evaluate the integral
of acceleration directly.

Instead, the speed is updated during each frame:

$$
\boxed{V_{n+1}=V_n+a(t_n)\Delta t_n}
$$

This is a first-order numerical integration method.

The resulting speed approximates the
continuous mathematical model.

Small numerical errors may accumulate
depending on the frame rate and time step.

Implementation: difficulty handling
in [game.js](../js/game.js).

---

## Score calculation

The total score consists of survival points
and asteroid destruction rewards.

$$
S_{\text{total}}=
S_{\text{survival}}+S_{\text{asteroids}}
$$

### Survival score

The number of survival points awarded
per second depends on the player's speed.

$$
\boxed{
R(V)=\max\left(0,20+\frac{V-300}{5}\right)
}
$$

The score is updated during each frame:

$$
S_{n+1}=S_n+R(V_n)\Delta t_n
$$

The corresponding continuous model is:

$$
S_{\text{survival}}(t)=
\int_0^t R(V(u))\,du
$$

### Asteroid destruction rewards

The reward depends on the initial health
of the destroyed asteroid.

| Initial health | Minimum reward | Maximum reward |
| ---: | ---: | ---: |
| 1 | 250 | 700 |
| 2 | 650 | 1100 |
| 3 | 1000 | 1550 |

The reward is a uniformly generated integer
within the corresponding interval.

If a reward is selected from the interval
$[a,b]$, its expected value is:

$$
E[R]=\frac{a+b}{2}
$$

The expected rewards before ammunition
deductions are therefore:

| Initial health | Expected reward |
| ---: | ---: |
| 1 | 475 |
| 2 | 875 |
| 3 | 1275 |

### Ammunition reward

If an asteroid awards additional ammunition,
a random deduction is applied to its score reward.

$$
R_{\text{final}}=R-D
$$

Where:

$$
300\leq D\leq500
$$

The expected deduction, conditional on
receiving ammunition, is:

$$
E[D]=\frac{300+500}{2}=400
$$

For a 3 HP asteroid that awards ammunition,
the expected final reward is:

$$
1275-400=875
$$

For the gameplay description, see
[Scoring](GAMEPLAY.md#scoring).

---

## Random number generation

The game uses pseudo-random numbers to
generate asteroid positions, health values,
spawn intervals and score rewards.

JavaScript provides the `Math.random()` function.

Its result belongs to the interval:

$$
0\leq U<1
$$

### Random decimal number

To generate a random decimal number
within the interval $[a,b)$:

$$
\boxed{R=a+U(b-a)}
$$

Implementation: `randomFloat()`
in [math.js](../js/math.js).

### Random integer

To generate a random integer between
integer endpoints $a$ and $b$, inclusive:

$$
\boxed{
R=a+\left\lfloor U(b-a+1)\right\rfloor
}
$$

Implementation: `randomInt()`
in [math.js](../js/math.js).

### Weighted random selection

The game can generate multiple asteroids
during a single spawning event.

Instead of assigning an equal probability
to every possible amount, the game selects
a value from a predefined pool.

For example:

```javascript
[1, 1, 1, 1, 2, 2, 2, 3, 3]
```

The probability of selecting a value $k$ is:

$$
P(k)=\frac{n_k}{N}
$$

Where:

- $n_k$ is the number of occurrences of $k$.
- $N$ is the total number of elements.

For the example pool:

| Amount | Occurrences | Probability |
| ---: | ---: | ---: |
| 1 | 4 | $4/9$ |
| 2 | 3 | $3/9$ |
| 3 | 2 | $2/9$ |

The expected number of asteroids generated
during one spawning event is:

$$
\begin{aligned}
E[N]
&=1\cdot\frac49+
2\cdot\frac39+
3\cdot\frac29\\
&=\frac{16}{9}\\
&\approx1.778
\end{aligned}
$$

This allows the distribution of generated
asteroids to be adjusted by modifying the pool.

---

## Time management

The game uses delta time to make movement
and other time-dependent operations
approximately independent of the frame rate.

Let $t_n$ and $t_{n-1}$ be consecutive
frame timestamps in milliseconds.

The elapsed time in seconds is:

$$
\Delta t=\frac{t_n-t_{n-1}}{1000}
$$

The game limits the maximum delta time:

$$
\boxed{
\Delta t=
\min\left(\frac{t_n-t_{n-1}}{1000},0.1\right)
}
$$

This prevents excessively large simulation
steps after interruptions.

However, when a frame takes longer than
the maximum allowed delta time, the simulation
advances less than the actual elapsed time.

### Timer accumulation

Periodic events use accumulated time.

$$
T_{n+1}=T_n+\Delta t
$$

When the accumulated time reaches
the required interval $I$:

$$
T\geq I
$$

The corresponding event is executed
and the interval is subtracted:

$$
T'=T-I
$$

The remaining time is preserved.

If multiple intervals have elapsed,
the operation can be repeated until:

$$
T<I
$$

This technique is used for periodic operations
such as ammunition regeneration and
explosion animation updates.

Spawning uses a related countdown timer,
where a new random interval is added
after each spawning event.

---

[Return to top](#mathematics) |
[Home](../README.md) |
[Gameplay](GAMEPLAY.md) |
[Architecture](ARCHITECTURE.md)
