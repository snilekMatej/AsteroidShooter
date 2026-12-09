import { Config } from "./config.js";

/**
 * Returns a random integer from min value to max value.
 * @param {number} min - the bottom boundry (included).
 * @param {number} max - the top boundary (NOT included).
 * @returns {number} - random integer in specified range.
 */
export function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
};
/**
 * Returns a random number from min value to max value.
 * @param {number} min - the bottom boundary (included).
 * @param {number} max - the top boundary (NOT oncluded).
 * @returns {number} - random number in specified range.
 */
export function randomFloat(min, max) {
    return Math.random() * (max - min) + min;
};
/**
 * Project projects provided 3D coordinates onto 2D plane.
 * @param {number} x - the x-position of the object.
 * @param {number} y - the y-position of the object.
 * @param {number} z - the z-position of the object.
 * @returns {number[]} - position.x ; position.y ; object.scale (size on the screen).
 */
export function project(x, y, z) {
    const scale = Config.FOCAL_LENGTH / x;
    return {
        x: Config.WIDTH / 2 + y * scale,
        y: Config.HEIGHT / 2 - z * scale,
        scale: scale
    };
};
/**
 * Rotates the position of the object on Z axis.
 * @param {Asteroid} object - object <class> whose XYZ coordinates will be affected.
 * @param {number} angle - the rotational ammount.
 */
export function rotateXY(object, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = object.x;
    const y = object.y;
    object.x =  x * cos + y * sin;
    object.y = -x * sin + y * cos;
};
/**
 * Rotates the position of the object on Y axis.
 * @param {Asteroid} object - object <class> whose XYZ coordinates will be affected.
 * @param {number} angle - the rotational ammount.
 */
export function rotateXZ(object, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = object.x;
    const z = object.z;
    object.x =  x * cos + z * sin;
    object.z = -x * sin + z * cos;
};
/**
 * Linear interpolation function.
 * - t = 0 -> a
 * - t = 1 -> b
 * - 0 < t < 1 -> value between a and b
 * - 1 < t or 0 > t -> vector extrapolation
 * @param {number} a - vector 1 [n] value.
 * @param {number} b - vector 2 [n] value.
 * @param {number} t - factor.
 * @returns {number} - returns a factored value from a to b.
 */
export function lerp(a, b, t) {
    return a + (b - a) * t;
}

console.log("math.js loaded");