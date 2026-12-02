import { Config } from "./config.js";

export function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
};
export function randomFloat(min, max) {
    return Math.random() * (max - min) + min;
};

export function project(x, y, z) {
    const scale = Config.FOCAL_LENGTH / x;

    return {
        x: Config.WIDTH / 2 + y * scale,
        y: Config.HEIGHT / 2 - z * scale,
        scale: scale
    };
};

export function rotateXY(object, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = object.x;
    const y = object.y;
    object.x =  x * cos + y * sin;
    object.y = -x * sin + y * cos;
};
export function rotateXZ(object, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = object.x;
    const z = object.z;
    object.x =  x * cos + z * sin;
    object.z = -x * sin + z * cos;
};

export function lerp(a, b, t) {
    return a + (b - a) * t;
}

console.log("math.js loaded");