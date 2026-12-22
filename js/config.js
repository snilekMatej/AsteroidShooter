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
    // Each menu maps display labels to typed values. The first entry is the default.
    MENU: {
        difficulty: { Normal: "Normal", Hard: "Hard" },
        ammo: { "10 rounds": 10, "15 rounds": 15, "20 rounds": 20, Unlimited: Infinity, None: 0, "3 rounds": 3, "5 rounds": 5 },
        health: { "3 HP": 3, "5 HP": 5, "10 HP": 10, Unlimited: Infinity, "1 HP": 1 },
        color: {
            Red: "#FF5555", Blue: "#5555FF", Green: "#55FF55",
            Yellow: "#FFFF55", Magenta: "#FF55FF", Grey: "#AAAAAA"
        },
        // Speed lost per second after death. Zero keeps the ship coasting.
        braking: { Normal: 150, Slow: 75, Fast: 300, Off: 0 }
    },
    get SHIP_COLORS() { return Object.values(this.MENU.color); },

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
    ASTEROID_TEXTURES: 5,
    SPRITE_TILE_SIZE: 64,
    MIN_HEALTH: 1,
    MAX_HEALTH: 3,

    // Spawning
    MIN_SPAWN_INTERVAL: 0.01,
    MAX_SPAWN_INTERVAL: 0.1,
    SPAWN_POOL: [1, 1, 1, 1, 2, 2, 2, 3, 3],

    // Bitmap font cell sizes in native pixels
    FONT_CELL: { width: 8, height: 14 },
    DIGIT_CELL: { width: 10, height: 15 },
    GAME_OVER_SCALE: 4,

    // Cockpit
    HULL_SEGMENTS: 10,
    AMMO_DISPLAY_DEFAULT: 10,
    CHARGE_SEGMENTS: 5,
    GAUGE_ON: "#55FF55",
    GAUGE_EMPTY: "#555555",
    GAUGE_DAMAGE: "#AA0000",

    // Player
    RESTART_DELAY: 1,
    ROTATION_SPEED: Math.PI / 12,
    COLISION_DEPTH: 30,

    // Difficulty
    INITIAL_SPEED: 300,
    EASY_SPEED_LIMIT: 1000,
    HARD_PEAK_ACCELERATION: 2.5,
    PEAK_ACCELERATION_TIME: 420,

    // Ammunition
    AMMO_REGEN_AMOUNT: 2,
    AMMO_REGEN_INTERVAL: 5,
    SHOOT_INTERVAL: 0.2,

    // Laser
    LASER_FRAME_DURATION: 0.02,
    LASER_CORE_COLOR: "#FFFFFF",
    MUZZLE_SHADOW: "#AA0000",
    MUZZLE_HIGHLIGHT: "#FF5555",
    LASER_START_WIDTH: 6,
    LASER_END_WIDTH: 1,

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
    EXPLOSION_SCALE: 1.5,
    FIRE_FRAME_MULTIPLIER: 2,
    EXPLOSION_TYPES: 3,
    EXPLOSION_FRAMES: 5,
    EXPLOSION_FRAME_DURATION: 0.08
};

export function menuSettings(selection = {}) {
    return Object.fromEntries(Object.entries(Config.MENU).map(([name, choices]) => {
        const label = selection[name] ?? Object.keys(choices)[0];
        return [name, choices[label]];
    }));
}
