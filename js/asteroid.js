import { Config } from "./config.js";
import { randomInt } from "./math.js";

export class Asteroid {
    constructor(x, y, z, health) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.health = health;
        this.initialHealth = health;
        this.explosionTimer = 0;
    }
    static generate(initial = false) {
        const x = initial ? randomInt(Config.MIN_INITIAL_DEPTH, Config.WORLD_DEPTH) : Config.WORLD_DEPTH;
        const y = randomInt(-Config.WORLD_WIDTH / 2, Config.WORLD_WIDTH / 2);
        const z = randomInt(-Config.WORLD_HEIGHT / 2, Config.WORLD_HEIGHT / 2);
        const health = randomInt(Config.MIN_HEALTH, Config.MAX_HEALTH);
        return new Asteroid(x, y, z, health);
    }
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