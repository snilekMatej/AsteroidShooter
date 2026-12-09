import { Config } from "./config.js";
import { Asteroid } from "./asteroid.js";
import { Input } from "./input.js";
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
    constructor(renderer) {
        this.renderer = renderer;
        this.input = new Input();
        this.highScore = 0;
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
        this.score              = 0;
        this.asteroids          = [];
        this.asteroidsDestoryed = 0;
        this.speed       = Config.INITIAL_SPEED;
        this.elapsedTime        = 0;
        this.ammo        = Config.INITIAL_AMMO;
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
        this.laserTimer = Math.max(0, this.laserTimer - deltaTime);
        if (!this.alive) {
            if (this.input.wasPressed("KeyR")) this.restart();
            return;
        }
        this.handleDifficulty(deltaTime);
        this.handleMovement(deltaTime);
        this.handleAmmo(deltaTime);
        this.handleShooting(deltaTime);
        this.handleAsteroids(deltaTime);
        if (this.alive) {
            this.handleSpawning(deltaTime);
            this.handleScore(deltaTime);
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
        this.renderer.clear();
        this.asteroids.sort((a, b) => b.x - a.x);
        for (const asteroid of this.asteroids) {
            this.drawAsteroid(asteroid);
        }
        this.drawLasers();
        this.drawCroshair();
        this.drawHUD()
        if (!this.alive) {
            this.renderer.text("GAME OVER",             Config.WIDTH / 2, Config.HEIGHT / 2,      "red",   60, true);
            this.renderer.text("Press R to play again", Config.WIDTH / 2, Config.HEIGHT / 2 + 48, "white", 21, true);
        }
    }
    /**
     * Handles drawing the HUD of the game.
     * That involvs:
     * - AMMO
     * - TIME
     * - SPEED
     * - KILLS
     * - HIGH SCORE
     * - SCORE
     */
    drawHUD() {
        this.renderer.text(`AMMO: ${this.ammo}/${Config.MAX_AMMO}`, 10, 20, "yellow", 14);
        this.renderer.text(`TIME: ${Math.floor(this.elapsedTime)}sec`, 10, 40, "yellow", 14);
        this.renderer.text(`SPEED: ${Math.floor(this.speed)}`, 10, 60, "yellow", 14);
        this.renderer.text(`KILLS: ${this.asteroidsDestoryed}`, 10, 80, "yellow", 14);
        this.renderer.text(`HIGH SCORE: ${Math.floor(this.highScore)}`, 140, 10, "#AAA", 14);
        this.renderer.text(`SCORE: ${Math.floor(this.score)}`, 180, 30, "white", 14);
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
        this.spawnTimer -= deltaTime;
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
                if (this.isVisible(asteroid)) {
                    this.alive = false;
                    return;
                }
                this.asteroids.splice(i, 1);
            }
        }
    }
    /**
     * Method for updating ammunition.
     * @param {number} deltaTime - current time difference.
     */
    handleAmmo(deltaTime) {
        this.ammoTimer += deltaTime;
        while (this.ammoTimer >= Config.AMMO_REGEN_INTERVAL) {
            this.ammoTimer -= Config.AMMO_REGEN_INTERVAL;
            this.ammo = Math.min(this.ammo + Config.AMMO_REGEN_AMOUNT, Config.MAX_AMMO);
        }
    }
    /**
     * Method for updating and detecting shooting.
     * @param {number} deltaTime - current time difference.
     */
    handleShooting(deltaTime) {
        this.shootTimer = Math.max(0, this.shootTimer - deltaTime);
        if (this.ammo <= 0) return;
        if (this.input.wasPressed("Space") || 
           (this.input.isKeyDown("Space")  && this.shootTimer <= 0)) {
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
        if (Config.HARD_DIFFICULTY) {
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
        return (
            position.x + radius >= 0 && position.x - radius <= Config.WIDTH &&
            position.y + radius >= 0 && position.y - radius <= Config.HEIGHT
        );
    }
    /**
     * Method for rewarding the player score for destroing asteroids.
     * @param {Asteroid} asteroid - object <class> with initialHealth for rewarding score.
     */
    rewardAsteroid(asteroid) {
        const range = Config.ASTEROID_REWARDS[asteroid.initialHealth - 1];
        let reward = randomInt(range[0], range[1]);
        if (asteroid.initialHealth === Config.AMMO_REWARD_HEALTH
            && this.ammo < Config.MAX_AMMO
            && Math.random() < Config.AMMO_REWARD_CHANCE) {
            this.ammo = Math.min(this.ammo + Config.AMMO_REWARD_AMMOUNT, Config.MAX_AMMO);
            const cost = Config.AMMO_REWARD_COST;
            reward -= randomInt(cost[0], cost[1]);
        }
        this.score += reward;
        this.asteroidsDestoryed++;
        this.highScore = Math.max(this.highScore, this.score);
    }
    /**
     * Method for shooting.
     * Detects asteroids on the path and destrois the closest one if detected.
     */
    shoot() {
        if (this.ammo <= 0) return;
        this.ammo--;
        this.laserTimer = Config.LASER_FRAME_DURATION * 2;
        this.laserDistance = Config.WORLD_DEPTH;
        let target = null;
        for (const asteroid of this.asteroids) {
            if (asteroid.x <= Config.COLISION_DEPTH
                || asteroid.health <= 0) continue;
            const distanceSquared = asteroid.y*asteroid.y + asteroid.z*asteroid.z;
            if (distanceSquared <= Config.ASTEROID_RADIUS**2 
                && (target === null || asteroid.x < target.x)) target = asteroid;
        }
        if (target !== null) {
            this.laserDistance = target.x;
            target.health--;
            if (target.health === 0) this.rewardAsteroid(target);
        }
    }
    /**
     * Method for drawing the aming croshair.
     */
    drawCroshair() {
        const x = Config.WIDTH / 2;
        const y = Config.HEIGHT / 2;
        const color = "#8F8";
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
        const offset = Config.LASER_OFFSET;
        const t = this.laserTimer > Config.LASER_FRAME_DURATION ? 0 : 0.5;
        const w1 = Config.LASER_START_WIDTH;
        const w2 = Math.min(w1, Math.max(Config.LASER_END_WIDTH, 4 * Config.FOCAL_LENGTH / this.laserDistance));
        for (const startX of [offset, Config.WIDTH - offset]) {
            this.drawLaser(startX, Config.HEIGHT, x, y, w1,     w2,     t, Config.LASER_COLOR);
            this.drawLaser(startX, Config.HEIGHT, x, y, w1 / 3, w2 / 3, t, Config.LASER_CORE_COLOR);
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
            const colors = ["#555", "#999", "#DDD"];
            this.renderer.circle(position.x, position.y, radius, colors[asteroid.health - 1]);
        } else {
            this.drawExplosion(position.x, position.y, radius, -asteroid.health);
        }
    }
    /**
     * Method for drawing explosions.
     * @param {number} x the center x-position of the explosion.
     * @param {number} y the center y-position of the explosion.
     * @param {number} radius the radius of the explosion.
     * @param {number} frame the current stage / frame of the explosion.
     */
    drawExplosion(x, y, radius, frame) {
        const colors = ["#FFD", "#FA3", "#C52", "#632", "#432"];
        const sizes = [1.0, 1.25, 0.875, 0.375, 0];
        if (frame < 0 || frame >= colors.length) return;
        if (sizes[frame] > 0) {
            this.renderer.circle(x, y, radius * sizes[frame], colors[frame]);
        }
        if (frame < 2) {
            this.renderer.circle(x, y, radius * (0.7 - frame * 0.2), "#FFF");
        }
        const distance = radius * (0.9 + frame * 0.35);
        const size =     radius * (0.3 - frame * 0.05);
        for (let i = 0; i < 12; i++) {
            const angle = i * Math.PI / 6;
            const px = x + Math.cos(angle) * distance;
            const py = y + Math.sin(angle) * distance;
            this.renderer.rect(px - size / 2, py - size / 2, size, size, colors[frame]);
        }
    }
};

console.log("game.js loaded");