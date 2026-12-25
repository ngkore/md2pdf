# Orbital Mechanics

An *orbit* is a **continuous fall** around a body. Gravity pulls a planet toward the Sun, while the planet’s forward motion carries it past the point where it would otherwise land. Together, these motions trace a curved path through space.

![The Sun and a planet on an elliptical path](images/orbits.svg "Figure 1. The orbital radius runs from the Sun to the planet.")

## Kepler’s laws of motion

Johannes Kepler used observations of Mars to describe planetary motion with three laws. Each law answers a different question about the path a planet follows.

1. **Shape.** A planet moves along an ellipse with the Sun at one focus.
2. **Speed.** A line from the Sun to the planet sweeps out equal areas in equal times.
3. **Period.** The square of the orbital period is proportional to the cube of the semi-major axis.

## Comparing the inner planets

The astronomical unit (AU) is approximately the average distance from Earth to the Sun. Measuring time in Earth years makes it easy to compare orbital periods.

| Planet | Semi-major axis (AU) | Period (years) |
| :--- | ---: | ---: |
| Mercury | 0.387 | 0.241 |
| Venus | 0.723 | 0.615 |
| Earth | 1.000 | 1.000 |
| Mars | 1.524 | 1.881 |

## Circular velocity

Imagine a small satellite orbiting a spherical planet. In a circular orbit the satellite’s speed stays constant even though its velocity changes direction. To find the required speed, equate gravitational acceleration to the centripetal acceleration at a distance `r` from the planet’s center. The result depends on the mass of the planet and the orbital radius. The satellite’s own mass cancels out, so two satellites with very different masses can follow the same path.

![Circular speed as a function of radius](images/velocity.png "Figure 2. Speed in km/s for a model planet with a surface orbital speed of 8 km/s.")

### A numerical example

Use kilometers and seconds throughout. The standard gravitational parameter for Earth is approximately 398600 cubic kilometers per second squared.

```python
from math import sqrt

def circular_speed(radius, mu=398600):
    if radius <= 0:
        raise ValueError("Radius must be positive")
    return sqrt(mu / radius)

print(circular_speed(6771))  # about 7.67 km/s
```

> **Remember** to measure <u>from the center</u>. Use the orbital radius `r`, not just the altitude. A spacecraft 400 km above Earth’s surface is approximately 6,771 km from its center.

#### Estimating the period

For a circular orbit, divide the circumference by the speed. With speed in km/s, the initial result is in ~~minutes~~ <mark>seconds</mark>. The following function returns the period in minutes.

```javascript
function period(radius, speed) {
  const distance = 2 * Math.PI * radius;
  return distance / speed / 60;
}
```

##### Working assumptions

- Treat Earth as a sphere.
  - Ignore the atmosphere.
  - Ignore perturbations from the Moon.

###### Checks before calculation

- [x] Use the same distance units in both inputs.
- [ ] Compare the result with a measured period.

---

> [!NOTE]
> All distances in the table are measured from Earth’s center.

> [!TIP]

> Keep the full precision of `speed` until the last step.

> [!IMPORTANT]
> Use **kilometers** for distance and **seconds** for time throughout the calculation.

> [!WARNING]
> Entering a radius in meters changes the predicted speed by a factor of about 32.

> [!CAUTION]
> A radius smaller than Earth’s radius puts the modeled path inside the planet.

## Reference calculations

The following table gives rounded circular speeds for a selection of orbital radii. Compare the trend with [circular velocity](#circular-velocity) or explore the [NASA science site](https://science.nasa.gov/).

| Radius (km) | Speed (km/s) | Period (minutes) |
|---:|---:|---:|
| 6700 | 7.713 | 90.96 |
| 6800 | 7.656 | 93.01 |
| 6900 | 7.601 | 95.07 |
| 7000 | 7.546 | 97.14 |
| 7100 | 7.493 | 99.23 |
| 7200 | 7.441 | 101.33 |
| 7300 | 7.389 | 103.45 |
| 7400 | 7.339 | 105.59 |
| 7500 | 7.290 | 107.73 |
| 7600 | 7.242 | 109.90 |
| 7700 | 7.195 | 112.07 |
| 7800 | 7.149 | 114.26 |
| 7900 | 7.103 | 116.47 |
| 8000 | 7.059 | 118.68 |
| 8100 | 7.015 | 120.92 |
| 8200 | 6.972 | 123.16 |
| 8300 | 6.930 | 125.42 |
| 8400 | 6.889 | 127.70 |
| 8500 | 6.848 | 129.98 |
| 8600 | 6.808 | 132.28 |
| 8700 | 6.769 | 134.60 |
| 8800 | 6.730 | 136.93 |
| 8900 | 6.692 | 139.27 |
| 9000 | 6.655 | 141.62 |
| 9100 | 6.618 | 143.99 |
| 9200 | 6.582 | 146.37 |
| 9300 | 6.547 | 148.76 |
| 9400 | 6.512 | 151.17 |
| 9500 | 6.477 | 153.58 |
| 9600 | 6.444 | 156.02 |
| 9700 | 6.410 | 158.46 |
| 9800 | 6.378 | 160.92 |
| 9900 | 6.345 | 163.39 |
| 10000 | 6.313 | 165.87 |
| 10100 | 6.282 | 168.36 |
| 10200 | 6.251 | 170.87 |
| 10300 | 6.221 | 173.39 |
| 10400 | 6.191 | 175.92 |
| 10500 | 6.161 | 178.46 |
| 10600 | 6.132 | 181.02 |
| 10700 | 6.103 | 183.58 |
| 10800 | 6.075 | 186.16 |
| 10900 | 6.047 | 188.76 |
| 11000 | 6.020 | 191.36 |
| 11100 | 5.992 | 193.97 |
| 11200 | 5.966 | 196.60 |
| 11300 | 5.939 | 199.24 |
| 11400 | 5.913 | 201.89 |
| 11500 | 5.887 | 204.55 |
| 11600 | 5.862 | 207.23 |

## Reproducible simulation

This *Python* example integrates a circular orbit using small time steps. Inspect the energy difference after each interval to see the effect of the finite step size.

```python
from dataclasses import dataclass
from math import hypot, sqrt, pi


@dataclass
class State:
    x: float
    y: float
    vx: float
    vy: float

    def radius(self):
        return hypot(self.x, self.y)

    def energy(self, mu):
        kinetic = (self.vx**2 + self.vy**2) / 2
        potential = -mu / self.radius()
        return kinetic + potential


def acceleration(state, mu):
    factor = -mu / state.radius()**3
    return factor * state.x, factor * state.y


def step(state, dt, mu):
    ax, ay = acceleration(state, mu)
    state.vx += ax * dt / 2
    state.vy += ay * dt / 2
    state.x += state.vx * dt
    state.y += state.vy * dt

    # Update acceleration at the new location.
    ax, ay = acceleration(state, mu)
    state.vx += ax * dt / 2
    state.vy += ay * dt / 2


def simulate(radius, steps, mu=398600):
    speed = sqrt(mu / radius)
    period = 2 * pi * radius / speed
    dt = period / steps
    state = State(radius, 0, 0, speed)
    initial = state.energy(mu)

    for i in range(steps):
        step(state, dt, mu)
        if i % 100 == 0:
            error = state.energy(mu) - initial
            print(f"Step {i}: current orbital radius is {state.radius():.3f} kilometers and the specific energy drift is {error:.8f} square kilometers per second squared.")

    return state


if __name__ == "__main__":
    for steps in (500, 1000, 2000):
        final = simulate(6771, steps)
        print(steps, final.radius())
```

