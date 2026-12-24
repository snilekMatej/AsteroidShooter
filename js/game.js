import { keyName } from "./preferences.js";
import { instruments, updateInstruments, drawDiodes } from "./diodes.js";
import { drawCockpit, fireFrame, inWindshield, muzzles } from "./cockpit.js";
import { Config, menuSettings } from "./config.js";
import { Asteroid } from "./asteroid.js";
import { Input } from "./input.js";
import { createStars } from "./stars.js";
import { project, rotateXY, rotateXZ, randomInt, randomFloat, lerp } from "./math.js";

export class Game {
    /**
     * Game class object is for handling the game aspects.
     * Main functions of this class are:
     * - restart()
     * - update()
     * - draw()
     * @param {Renderer} renderer - custom renderer for drawing in game objects.
     */
    constructor(renderer, settings, input = new Input()) {
        this.renderer = renderer;
        this.input = input;
        this.settings = { ...menuSettings(), ...settings };
        this.highScore = 0;
        this.achievements = new Set();
        this.restart();
    }
    /**
     * Restarts the game.
     * This involvs:
     * - current score
     * - asteroids
     * - game speed
     * - ammunition
     * - alive status
     * - related timers
     * - ...
     * 
     * Generates the starting asteroid field
     */
    restart() {
        this.paused = false;
        this.deathTime = 0;
        this.impacts = [];
        this.stars = createStars();
        this.score              = 0;
        this.asteroids          = [];
        this.asteroidsDestoryed = 0;
        this.speed       = Config.INITIAL_SPEED;
        this.elapsedTime        = 0;
        this.longestWithoutShooting = this.longestWithoutHit = 0;
        this.peakSpeed = this.speed;
        this.ammo = this.settings.ammo;
        this.health = this.settings.health;
        this.panel = instruments(this, !!this.panel);
        this.ammoTimer          = 0;
        this.laserTimer         = 0;
        this.laserDistance = Config.WORLD_DEPTH;
        this.shootTimer         = 0;
        this.alive              = true;
        this.spawnTimer         = 0;
        for (let i = 0; i < Config.INITIAL_ASTEROIDS; i++) {
            this.asteroids.push(Asteroid.generate(true));
        }
    }
    /**
     * Updates the current game state.
     * During the processing are handled:
     * - difficulty
     * - movement
     * - shooting
     * - asteroids
     * - spawning
     * - score
     * 
     * Handles restarting based on alive state.
     * @param {number} deltaTime - current time difference.
     */
    update(deltaTime) {
        if (this.paused) return;
        for (const impact of this.impacts) impact.age += deltaTime;
        if (this.impacts.length) {
            const duration = Config.EXPLOSION_FRAMES * Config.EXPLOSION_FRAME_DURATION;
            this.impacts = this.impacts.filter(impact => impact.age < duration);
        }
        this.laserTimer = Math.max(0, this.laserTimer - deltaTime);
        if (!this.alive) {
            const remaining = Math.max(0, Config.DEATH_STOP_SECONDS - this.deathTime);
            this.deathTime += deltaTime;
            const moving = Math.min(deltaTime, remaining);
            const nextSpeed = remaining ? this.speed * (remaining - moving) / remaining : 0;
            const distance = (this.speed + nextSpeed) / 2 * moving;
            this.speed = nextSpeed;
            for (const rock of this.asteroids) {
                rock.x -= distance;
                if (rock.health <= 0) rock.updateExplosion(deltaTime);
            }
            if (this.deathTime >= Config.RESTART_DELAY) {
                if (this.input.wasPressed("Space")) return "menu";
                if (this.input.wasPressed("KeyR")) this.restartAfterDeath();
            }
            return;
        }
        const speed = Math.floor(this.speed);
        const best = Math.floor(this.highScore);
        this.handleDifficulty(deltaTime);
        this.peakSpeed = Math.max(this.peakSpeed, this.speed);
        // Include the interval ending on this frame, even on a fatal impact.
        this.longestWithoutShooting = Math.max(this.longestWithoutShooting,
            this.elapsedTime - Math.max(0, this.panel.lastShot));
        this.longestWithoutHit = Math.max(this.longestWithoutHit, this.elapsedTime - this.panel.hit);
        if (Math.floor(this.speed) > speed) this.panel.speed = this.elapsedTime;
        this.handleMovement(deltaTime);
        this.handleAmmo(deltaTime);
        this.handleShooting(deltaTime);
        this.handleAsteroids(deltaTime);
        if (this.alive) {
            this.handleSpawning(deltaTime);
            this.handleScore(deltaTime);
            if (Math.floor(this.score) > best) this.panel.best = true;
            if (this.trackAchievements) updateInstruments(this);
        }
    }
    /**
     * Draws the current state of the game.
     * The method draws:
     * - background
     * - asteroids - from furthest to closest
     * - lasers
     * - croshair
     * - HUD - related game info
     * 
     * Also draws the GAME OVER and restart text.
     */
    draw() {
        const r = this.renderer;
        const flash = !this.alive && this.deathTime < Config.FIRE_FRAME_DURATION;
        r.clear(flash ? "#fff" : Config.BACKGROUND_COLOR);
        if (!flash) r.starfield(this.stars);
        this.asteroids.sort((a, b) => b.x - a.x);
        for (const asteroid of this.asteroids) this.drawAsteroid(asteroid);
        if (this.alive) {
            this.drawLasers();
            this.drawCroshair();
        }
        for (const { x, y, scale, age, explosionRow } of this.impacts) {
            this.drawExplosion(x, y, Config.ASTEROID_RADIUS * scale,
                Math.floor(age / Config.EXPLOSION_FRAME_DURATION), explosionRow);
        }
        drawCockpit(r, this);
        drawDiodes(r, this);
        if (!this.alive) {
            r.fire(fireFrame(this.deathTime));
            if (this.deathTime >= Config.RESTART_DELAY) {
                this.drawDeathMessage(r);
            }
        }
    }
    get trackAchievements() { return true; }
    togglePause() {
        if (!this.alive) return;
        this.paused = !this.paused;
        const ctx = this.sounds?.context;
        if (ctx) {
            const change = this.paused ? ctx.suspend() : ctx.resume();
            change.catch(error => console.warn("Audio pause unavailable", error));
        }
    }

    drawPause() {
        const r = this.renderer;
        r.rect(110, 115, 240, 90, "#00AAAA");
        r.rect(112, 117, 236, 86, "#000000");
        r.text("PAUSED", 230, 138, "#FFFF55", 2);
        r.text("PRESS " + keyName(this.input,"KeyP") + " TO RESUME", 230, 166, "#FFFFFF");
        r.text("ESC FOR MENU", 230, 187, "#55FFFF");
    }

    restartAfterDeath() {
        this.sounds?.stop?.();
        this.restart();
    }

    drawDeathMessage(r) {
        r.text("GAME OVER", 230, 136, "#AA0000", Config.GAME_OVER_SCALE);
        r.text("Press " + keyName(this.input,"KeyR") + " to play again", 230, 176, "#FFFFFF");
        r.text("Press " + keyName(this.input,"Space") + " to go to menu", 230, 196, "#FFFFFF");
    }
    /**
     * Method for updating asteroid position based on player movement inputs.
     * @param {number} deltaTime - current time difference.
     */
    handleMovement(deltaTime) {
        let horizontal = 0;
        let vertical   = 0;
        if (this.input.isKeyDown("KeyA")
         || this.input.isKeyDown("ArrowLeft")) {
            horizontal -= 1;
        }
        if (this.input.isKeyDown("KeyD")
         || this.input.isKeyDown("ArrowRight")) {
            horizontal += 1;
        }
        if (this.input.isKeyDown("KeyW")
         || this.input.isKeyDown("ArrowUp")) {
            vertical += 1;
        }
        if (this.input.isKeyDown("KeyS")
         || this.input.isKeyDown("ArrowDown")) {
            vertical -= 1;
        }
        const angle = Config.ROTATION_SPEED * deltaTime;
        if (!horizontal && !vertical) return;
        for (const star of this.stars) {
            rotateXY(star, horizontal * angle);
            rotateXZ(star, vertical * angle);
        }
        for (const asteroid of this.asteroids) {
            rotateXY(asteroid, horizontal * angle);
            rotateXZ(asteroid, vertical   * angle);
        }
    }
    /**
     * Method for spawning new asteroids.
     * @param {number} deltaTime - current time difference.
     */
    handleSpawning(deltaTime) {
        if (this.settings.difficulty === "Hard") this.asteroids.push(Asteroid.generate());
        this.spawnTimer -= deltaTime * Math.max(1, this.speed / Config.INITIAL_SPEED);
        while (this.spawnTimer <= 0) {
            const pool = Config.SPAWN_POOL;
            const amount = pool[randomInt(0, pool.length - 1)];
            for (let i = 0; i < amount; i++) {
                this.asteroids.push(Asteroid.generate());
            }
            this.spawnTimer += randomFloat(Config.MIN_SPAWN_INTERVAL, Config.MAX_SPAWN_INTERVAL);
        }
    }
    /**
     * Method for updating asteroids based on position and health.
     * @param {number} deltaTime - current time difference.
     */
    handleAsteroids(deltaTime) {
        const previousImpacts = this.impacts.length;
        for (let i = this.asteroids.length - 1; i >= 0; i--) {
            const asteroid = this.asteroids[i];
            asteroid.x -= this.speed * deltaTime;
            // Asteroid explosion logic.
            if (asteroid.health <= 0) {
                asteroid.updateExplosion(deltaTime);
                if (asteroid.health <= -Config.EXPLOSION_FRAMES
                 || asteroid.x      <=  Config.COLISION_DEPTH) {
                    this.asteroids.splice(i, 1);
                }
                continue;
            }
            // Asteroid colision with player and removal from world.
            if (asteroid.x <= Config.COLISION_DEPTH) {
                this.asteroids.splice(i, 1);
                // Test at the crossing plane even if a long frame passed the camera.
                asteroid.x = Config.COLISION_DEPTH;
                if (this.isVisible(asteroid) && this.acceptImpact(asteroid)) {
                    this.impacts.push({ ...project(asteroid.x, asteroid.y, asteroid.z), explosionRow: asteroid.explosionRow, age: 0 });
                    this.panel.hit = this.elapsedTime;
                    this.health = Math.max(0, this.health - asteroid.health);
                    this.alive = this.health > 0;
                }
            }
        }
        // Simultaneous collisions share one cue, with death taking priority.
        if (this.impacts.length > previousImpacts) {
            this.sounds?.play(this.alive ? "player_hit" : "player_death");
        }
    }
    acceptImpact() { return true; }

    /**
     * Method for updating ammunition.
     * @param {number} deltaTime - current time difference.
     */
    handleAmmo(deltaTime) {
        this.ammoTimer += deltaTime;
        while (this.ammoTimer >= Config.AMMO_REGEN_INTERVAL) {
            this.ammoTimer -= Config.AMMO_REGEN_INTERVAL;
            this.ammo = Math.min(this.ammo + Config.AMMO_REGEN_AMOUNT, this.settings.ammo);
        }
    }
    /**
     * Method for updating and detecting shooting.
     * @param {number} deltaTime - current time difference.
     */
    handleShooting(deltaTime) {
        this.shootTimer = Math.max(0, this.shootTimer - deltaTime);
        const held = this.input.isKeyDown("Space");
        if (!held || this.ammo <= 0) this.panel.auto = null;
        const pressed = this.input.wasPressed("Space");
        if (this.ammo <= 0) {
            if (pressed) this.sounds?.play("no_ammo");
            return;
        }
        if (pressed || (held && this.shootTimer <= 0)) {
            if (!pressed && this.panel.auto === null) this.panel.auto = this.elapsedTime;
            this.shoot();
            this.shootTimer = Config.SHOOT_INTERVAL;
        }
    }
    /**
     * Method for updating game speed / difficulty.
     * @param {number} deltaTime - current time difference.
     */
    handleDifficulty(deltaTime) {
        this.elapsedTime += deltaTime;
        const T = Config.PEAK_ACCELERATION_TIME;
        const t = this.elapsedTime / T;
        const curve = t ** 4 * Math.exp(4 * (1 - t));
        let acceleration;
        if (this.settings.difficulty === "Hard") {
            const u = Math.min(t, 1);
            const base = u * u * (3 - 2 * u);
            acceleration = (Config.HARD_PEAK_ACCELERATION - 1) * curve + base;
        } else {
            const peak = (Config.EASY_SPEED_LIMIT - Config.INITIAL_SPEED) / (T * 24 * Math.exp(4) / 1024);
            acceleration = peak * curve;
        }
        this.speed += acceleration * deltaTime;
    }
    /**
     * Method for updating score.
     * @param {number} deltaTime - current time difference.
     */
    handleScore(deltaTime) {
        const scorePerSecond = Config.SURVIVAL_SCORE_PER_SECOND
        + (this.speed - Config.SURVIVAL_SCORE_BASE_SPEED)
        / Config.SURVIVAL_SCORE_SPEED_DIVISOR;
        this.score    += Math.max(0, scorePerSecond) * deltaTime;
        this.highScore = Math.max(this.highScore, this.score);
    }
    /**
     * Method for detecting asteroids in view.
     * (mostly for detecting colision with player)
     * @param {Asteroid} asteroid - object <class> with XYZ coordinates for detecting visibility on the scrreen.
     * @returns {boolean} True, if the asteroid is visible on the screen.
     */
    isVisible(asteroid) {
        if (asteroid.x <= 0) return false;
        const position = project(asteroid.x, asteroid.y, asteroid.z);
        const radius = Config.ASTEROID_RADIUS * position.scale;
        const masks = this.renderer?.visibilityMasks;
        return masks?.rockVisible
            ? masks.rockVisible(asteroid.texture, asteroid.health, position.x, position.y, radius)
            : inWindshield(position.x, position.y, radius);
    }

    // Predict on the current heading, regardless of the warning lamp's blink phase.
    impactImminent(rock) {
        return this.alive && rock.health > 0 && rock.x > Config.COLISION_DEPTH &&
            rock.x <= Config.COLISION_DEPTH + this.speed * Config.IMPACT_WARNING &&
            this.isVisible({ ...rock, x: Config.COLISION_DEPTH });
    }
    /**
     * Method for rewarding the player score for destroing asteroids.
     * @param {Asteroid} asteroid - object <class> with initialHealth for rewarding score.
     */
    rewardAsteroid(asteroid) {
        const range = Config.ASTEROID_REWARDS[asteroid.initialHealth - 1];
        let reward = randomInt(range[0], range[1]);
        if (asteroid.initialHealth === Config.AMMO_REWARD_HEALTH
            && this.ammo < this.settings.ammo
            && Math.random() < Config.AMMO_REWARD_CHANCE) {
            this.panel.bonus = this.elapsedTime;
            this.ammo = Math.min(this.ammo + Config.AMMO_REWARD_AMMOUNT, this.settings.ammo);
            const cost = Config.AMMO_REWARD_COST;
            reward -= randomInt(cost[0], cost[1]);
        }
        this.panel.kill = this.elapsedTime;
        this.panel.rockScore += reward;
        this.score += reward;
        this.asteroidsDestoryed++;
        this.highScore = Math.max(this.highScore, this.score);
    }
    /**
     * Method for shooting.
     * Detects asteroids on the path and destrois the closest one if detected.
     */
    target() {
        let target = null;
        for (const asteroid of this.asteroids) {
            if (asteroid.x <= Config.COLISION_DEPTH
                || asteroid.health <= 0) continue;
            const distanceSquared = asteroid.y*asteroid.y + asteroid.z*asteroid.z;
            if (distanceSquared <= Config.ASTEROID_RADIUS**2
                && (target === null || asteroid.x < target.x)) target = asteroid;
        }
        return target;
    }
    shoot() {
        if (this.ammo <= 0) return;
        this.sounds?.play("laser_shoot");
        this.ammo--;
        this.panel.lastShot = this.elapsedTime;
        if (!this.ammo) {
            this.panel.hot = true;
            this.panel.auto = null;
        }
        this.laserTimer = Config.LASER_FRAME_DURATION * 2;
        this.laserDistance = Config.WORLD_DEPTH;
        const target = this.target();
        if (target !== null) {
            this.laserDistance = target.x;
            if (target.health === 1 && this.impactImminent(target)) this.panel.intercepted = true;
            target.health--;
            this.sounds?.play(target.health === 0 ? "asteroid_kill" : "asteroid_hit");
            if (target.health === 0) this.rewardAsteroid(target);
        }
    }
    /**
     * Method for drawing the aming croshair.
     */
    drawCroshair() {
        const x = Config.WIDTH / 2;
        const y = Config.HEIGHT / 2;
        const color = "#55FF55";
        this.renderer.line(x - 10, y, x - 3, y, color, 2);
        this.renderer.line(x + 3, y, x + 10, y, color, 2);
        this.renderer.line(x, y - 10, x, y - 3, color, 2);
        this.renderer.line(x, y + 3, x, y + 10, color, 2);
    }
    /**
     * Method for drawing one laser.
     * @param {number} x1 - the x-position of the start of the laser.
     * @param {number} y1 - the y-position of the start of the laser.
     * @param {number} x2 - the x-position of the end of the laser.
     * @param {number} y2 - the y-position of the end of the laser.
     * @param {number} w1 - the start width of the laser.
     * @param {number} w2 - the end width of the laser.
     * @param {number} t - the time duration (length)
     * @param {Color} color - the laser color.
     */
    drawLaser(x1, y1, x2, y2, w1, w2, t, color) {
        const x = lerp(x1, x2, t);
        const y = lerp(y1, y2, t);
        const w = lerp(w1, w2, t);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const length = Math.hypot(dx, dy);
        if (length === 0) return;
        const nx = -dy / length;
        const ny = dx / length;
        this.renderer.polygon([
            [x  + nx * w  / 2, y  + ny * w  / 2],
            [x2 + nx * w2 / 2, y2 + ny * w2 / 2],
            [x2 - nx * w2 / 2, y2 - ny * w2 / 2],
            [x  - nx * w  / 2, y  - ny * w  / 2]],
            color);
    }
    /**
     * Method for drawing all lasers.
     */
    drawLasers() {
        if (this.laserTimer <= 0) return;
        const x = Config.WIDTH  / 2;
        const y = Config.HEIGHT / 2;
        const t = this.laserTimer > Config.LASER_FRAME_DURATION ? 0 : 0.5;
        const w1 = Config.LASER_START_WIDTH;
        const w2 = Math.min(w1, Math.max(Config.LASER_END_WIDTH, 4 * Config.FOCAL_LENGTH / this.laserDistance));
        for (const [startX, startY] of muzzles) {
            this.drawLaser(startX, startY, x, y, w1,     w2,     t, this.settings.color);
            this.drawLaser(startX, startY, x, y, w1 / 3, w2 / 3, t, Config.LASER_CORE_COLOR);
        }
    }
    /**
     * Method for drawing provided asteroid.
     * @param {Asteroid} asteroid - object <class> which will be drawn on its XYZ position and with color based of its health.
     */
    drawAsteroid(asteroid) {
        if (asteroid.x <= Config.COLISION_DEPTH) return;
        const position = project(asteroid.x, asteroid.y, asteroid.z);
        const radius = Config.ASTEROID_RADIUS * position.scale;
        if (asteroid.health > 0) {
            this.renderer.asteroid(asteroid.texture, asteroid.health, position.x, position.y, radius);
        } else {
            this.drawExplosion(position.x, position.y, radius, Math.abs(asteroid.health), asteroid.explosionRow);
        }
    }
    drawExplosion(x, y, radius, frame, row) {
        if (frame < 0 || frame >= Config.EXPLOSION_FRAMES) return;
        // Leave room for the expanding debris around the original asteroid.
        this.renderer.explosion(row, frame, x, y, radius * Config.EXPLOSION_SCALE);
    }
};

console.log("game.js loaded");
