import { Config } from "./config.js";
import { randomInt } from "./math.js";

export class Asteroid {
    /**
     * Asteroid object that contains position, health ...
     * @param {number} x - the x-position of the asteroid.
     * @param {number} y - the y-position of the asteroid.
     * @param {number} z - the z-position of the asteroid.
     * @param {number} health - the health of the asteroid.
     */
    constructor(x, y, z, health) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.health = health;
        this.initialHealth = health;
        this.texture = randomInt(1, Config.ASTEROID_TEXTURES);
        this.explosionRow = randomInt(0, Config.EXPLOSION_TYPES - 1);
        this.explosionTimer = 0;
    }
    /**
     * Generates new asteroid .
     * @param {boolean} initial - if True, the x.position is random, otherwise it is set to the furthest position.
     * @returns {Asteroid} - Asteroid with generated position and random health.
     */
    static generate(initial = false) {
        const x = initial
        ? randomInt(Config.MIN_INITIAL_DEPTH, Config.WORLD_DEPTH)
        : Config.WORLD_DEPTH;
        const y = randomInt(-Config.WORLD_WIDTH / 2, Config.WORLD_WIDTH / 2);
        const z = randomInt(-Config.WORLD_HEIGHT / 2, Config.WORLD_HEIGHT / 2);
        const health = randomInt(Config.MIN_HEALTH, Config.MAX_HEALTH);
        return new Asteroid(x, y, z, health);
    }
    /**
     * Updates the asteroid explosion animation.
     * @param {number} deltaTime - current time difference.
     */
    updateExplosion(deltaTime) {
        if (this.health > 0) return;
        this.explosionTimer += deltaTime;
        while (this.explosionTimer >= Config.EXPLOSION_FRAME_DURATION) {
            this.explosionTimer -= Config.EXPLOSION_FRAME_DURATION;
            this.health--;
        }
    }
}

console.log("asteroid.js loaded");
