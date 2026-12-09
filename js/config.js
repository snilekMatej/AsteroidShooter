/**
 * Settings of the game:
 * - Display
 * - World
 * - Asteroids
 * - Spawning
 * - Player
 * - Difficulty
 * - Ammunition
 * - Laser
 * - Score
 * - Projection
 * - Explosion
 */
export const Config = {
    // Display
    WIDTH: 460,
    HEIGHT: 320,
    SCALE: 2,
    BACKGROUND_COLOR: "#202848",

    // World
    WORLD_DEPTH: 1000,
    WORLD_WIDTH: 2600,
    WORLD_HEIGHT: 1800,

    // Asteroids
    INITIAL_ASTEROIDS: 10,
    MIN_INITIAL_DEPTH: 500,
    ASTEROID_RADIUS: 20,
    MIN_HEALTH: 1,
    MAX_HEALTH: 3,

    // Spawning
    MIN_SPAWN_INTERVAL: 0.01,
    MAX_SPAWN_INTERVAL: 0.1,
    SPAWN_POOL: [1, 1, 1, 1, 2, 2, 2, 3, 3],

    // Player
    ROTATION_SPEED: Math.PI / 12,
    COLISION_DEPTH: 30,

    // Difficulty
    INITIAL_SPEED: 300,
    EASY_SPEED_LIMIT: 1000,
    HARD_PEAK_ACCELERATION: 2.5,
    PEAK_ACCELERATION_TIME: 420,
    HARD_DIFFICULTY: false,

    // Ammunition
    INITIAL_AMMO: 10,
    MAX_AMMO: 10,
    AMMO_REGEN_AMOUNT: 2,
    AMMO_REGEN_INTERVAL: 5,
    SHOOT_INTERVAL: 0.2,

    // Laser
    LASER_FRAME_DURATION: 0.02,
    LASER_COLOR: "#4E7",
    LASER_CORE_COLOR: "#DFD",
    LASER_START_WIDTH: 6,
    LASER_END_WIDTH: 1,
    LASER_OFFSET: 120,

    // Score
    SURVIVAL_SCORE_PER_SECOND: 20,
    SURVIVAL_SCORE_BASE_SPEED: 300,
    SURVIVAL_SCORE_SPEED_DIVISOR: 5,
    ASTEROID_SCORE: 1000,
    ASTEROID_REWARDS: [[150, 700], [600, 1000], [1000, 1500]],
    AMMO_REWARD_HEALTH: 3,
    AMMO_REWARD_CHANCE: 0.5,
    AMMO_REWARD_AMMOUNT: 1,
    AMMO_REWARD_COST: [300, 500],

    // Projection
    FOCAL_LENGTH: 200,

    // Explosion
    EXPLOSION_FRAMES: 5,
    EXPLOSION_FRAME_DURATION: 0.08
};

console.log("config.js loaded");