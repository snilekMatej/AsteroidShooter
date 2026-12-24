import { alignCockpit, heatedCockpit } from "./cockpit.js";
import { Config } from "./config.js"
import { project } from "./math.js";

// Read alpha once on ship selection. Sample the same nearest-neighbor pixels as drawTile.
export class VisibilityMasks {
    constructor(cockpit, rocks) {
        this.cockpit = cockpit;
        this.rocks = rocks;
    }

    rockVisible(texture, health, x, y, radius) {
        const size = Config.SPRITE_TILE_SIZE;
        const left = x - radius, top = y - radius;
        const right = Math.min(Config.WIDTH, x + radius);
        const bottom = Math.min(Config.HEIGHT, y + radius);
        if (right <= 0 || bottom <= 0 || left >= right || top >= bottom) return false;
        const scale = size / (2 * radius);
        const first = Math.max(0, Math.ceil(left - 0.5));
        for (let py = Math.max(0, Math.ceil(top - 0.5)); py + 0.5 < bottom; py++) {
            const sy = (health - 1) * size + Math.floor((py + 0.5 - top) * scale);
            for (let px = first; px + 0.5 < right; px++) {
                if (this.cockpit.data[4 * (py * this.cockpit.width + px) + 3]) continue;
                const sx = (texture - 1) * size + Math.floor((px + 0.5 - left) * scale);
                if (this.rocks.data[4 * (sy * this.rocks.width + sx) + 3]) return true;
            }
        }
        return false;
    }
}

/**
 * Renderer class handles all the drawing operations on the canvas.
 * Provides methods for drawing shapes, text, and images.
 */
export class Renderer {
    constructor() {
        this.canvas = document.getElementById("gameCanvas");
        this.ctx = this.canvas.getContext("2d");
        this.canvas.width = Config.WIDTH;
        this.canvas.height = Config.HEIGHT;
        this.canvas.style.width = `${Config.WIDTH * Config.SCALE}px`;
        this.ctx.imageSmoothingEnabled = false;
        this.font = new Image();
        this.font.src = new URL("../assets/fonts/ascii_dos.png", import.meta.url).href;
        this.digits = new Image();
        this.digits.src = new URL("../assets/fonts/digits_atlas.png", import.meta.url).href;
        this.tints = new Map();
        this.starAtlas = new Image();
        this.logo = new Image();
        this.logo.src = new URL("../assets/ASTEROID_SHOOTER.png", import.meta.url).href;
        this.starAtlas.src = new URL("../assets/sprites/star_atlas.png", import.meta.url).href;
        this.asteroidAtlas = new Image();
        this.asteroidAtlas.src = new URL("../assets/sprites/asteroids_atlas.png", import.meta.url).href;
        this.flamesAtlas = new Image();
        this.flamesAtlas.src = new URL("../assets/sprites/flames_atlas.png", import.meta.url).href;
        this.smallExplosion = new Image();
        this.smallExplosion.src = new URL("../assets/sprites/small_explosion_animation.png", import.meta.url).href;
        this.explosionAtlas = new Image();
        this.explosionAtlas.src = new URL("../assets/sprites/explosions_atlas.png", import.meta.url).href;
    }

    async loadCockpit(color) {
        const name = Object.keys(Config.MENU.color).find(key => Config.MENU.color[key] === color);
        const image = new Image();
        image.src = new URL(`../assets/sprites/cockpit_${name.toLowerCase()}.png`, import.meta.url).href;
        await Promise.all([image.decode(), this.font.decode(), this.digits.decode(),
            this.flamesAtlas.decode(), this.smallExplosion.decode(), this.starAtlas.decode()]);
        this.cockpit = alignCockpit(image);
        this.hotCockpit = heatedCockpit(this.cockpit);
        this.visibilityMasks = null;
        if (await this.asteroidAtlas.decode().then(() => true, () => false)) {
            const sheet = document.createElement("canvas");
            sheet.width = this.asteroidAtlas.naturalWidth;
            sheet.height = this.asteroidAtlas.naturalHeight;
            const ctx = sheet.getContext("2d");
            ctx.drawImage(this.asteroidAtlas, 0, 0);
            this.visibilityMasks = new VisibilityMasks(
                this.cockpit.getContext("2d").getImageData(0, 0, Config.WIDTH, Config.HEIGHT),
                ctx.getImageData(0, 0, sheet.width, sheet.height)
            );
        }
    }

    starfield(stars) {
        const { WIDTH, HEIGHT, STAR_TILE_SIZE: size } = Config;
        for (const star of stars) {
            if (star.x <= 0) continue;
            const point = project(star.x, star.y, star.z);
            // Canvas coordinates start at pixel edges. The 2x2 stars occupy
            // the lower-right of their cells, centered at (2,2) instead of (1.5,1.5).
            const center = size / 2 + (star.tile === 2 || star.tile === 3 ? 0.5 : 0);
            const x = Math.round(point.x - center);
            const y = Math.round(point.y - center);
            if (x + size <= 0 || y + size <= 0 || x >= WIDTH || y >= HEIGHT) continue;
            this.ctx.drawImage(this.starAtlas, star.tile * size, 0, size, size, x, y, size, size);
        }
    }

    fire({ column, row, step }) {
        const { WIDTH, HEIGHT } = Config;
        this.ctx.drawImage(this.flamesAtlas, column * WIDTH, row * HEIGHT, WIDTH, HEIGHT,
            0, 0, WIDTH, HEIGHT);
        // Use elapsed steps so bursts don't restart when the flame column loops.
        const { COCKPIT_BURSTS, SMALL_EXPLOSION_FRAMES, SPRITE_TILE_SIZE } = Config;
        const first = Math.max(0, step - SMALL_EXPLOSION_FRAMES + 1);
        for (let start = first; start <= step && start < COCKPIT_BURSTS.length; start++) {
            for (const [x, y] of COCKPIT_BURSTS[start]) {
                this.drawTile(this.smallExplosion, step - start, 0, x, y, SPRITE_TILE_SIZE / 2);
            }
        }
    }

    asteroid(texture, health, x, y, radius) {
        const atlas = this.asteroidAtlas;
        if (!atlas.complete || !atlas.naturalWidth) {
            // Keep asteroids visible while loading or if the asset is missing.
            this.circle(x, y, radius, ["#555", "#999", "#DDD"][health - 1]);
            return;
        }
        this.drawTile(atlas, texture - 1, health - 1, x, y, radius);
    }

    explosion(row, frame, x, y, radius) {
        const atlas = this.explosionAtlas;
        if (!atlas.complete || !atlas.naturalWidth) {
            this.circle(x, y, radius, ["#FFFFFF", "#FFFF55", "#FF5555", "#AA0000", "#555555"][frame]);
            return;
        }
        this.drawTile(atlas, frame, row, x, y, radius);
    }

    drawTile(atlas, column, row, x, y, radius) {
        const size = Config.SPRITE_TILE_SIZE;
        this.ctx.drawImage(atlas,
            column * size, row * size, size, size,
            x - radius, y - radius, radius * 2, radius * 2);
    }
    /**
     * Clears the canvas with a specified background color.
     * @param {Color} color - The color to fill the canvas with. Defaults to Config.BACKGROUND_COLOR.
     */
    clear(color = Config.BACKGROUND_COLOR) {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    /**
     * Draws a rectangle on the canvas.
     * @param {number} x - the x-coordinate of the rectangle's top-left corner.
     * @param {number} y - the y-coordinate of the rectangle's top-left corner.
     * @param {number} width - the width of the rectangle.
     * @param {number} height - the height of the rectangle.
     * @param {Color} color - the color of the rectangle.
     */
    rect(x, y, width, height, color) {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, y, width, height)
    }
    /**
     * Draws a circle on the canvas.
     * @param {number} x - middle x-coordinate of the circle.
     * @param {number} y - middle y-coordinate of the circle.
     * @param {number} radius - radius of the circle.
     * @param {Color} color - color of the circle.
     */
    circle(x, y, radius, color) {
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
    }
    /**
     * Draws a line on the canvas.
     * @param {number} x1 - the x-coordinate of the line's starting point.
     * @param {number} y1 - the y-coordinate of the line's starting point.
     * @param {number} x2 - the x-coordinate of the line's ending point.
     * @param {number} y2 - the y-coordinate of the line's ending point.
     * @param {Color} color - the color of the line.
     * @param {number} width - the width of the line. Defaults to 1.
     */
    line(x1, y1, x2, y2, color, width = 1) {
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = width;
        this.ctx.beginPath();
        this.ctx.moveTo(x1, y1);
        this.ctx.lineTo(x2, y2);
        this.ctx.stroke();
    }
    /**
     * Draws a polygon on the canvas.
     * @param {Array[number[]]} points - ordered vertecies of the polygon in order.
     * @param {Color} color - color of the polygon.
     */
    polygon(points, color) {
        if (points.length < 3) return;
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i++) {
            this.ctx.lineTo(points[i][0], points[i][1]);
        }
        this.ctx.closePath();
        this.ctx.fill();
    }
    // Tint the white glyph mask once per atlas and color.
    tintedFont(atlas, color) {
        if (color === "#FFFFFF" || color === "white") return atlas;
        const key = atlas.src + color;
        if (!this.tints.has(key)) {
            const sheet = document.createElement("canvas");
            sheet.width = atlas.naturalWidth;
            sheet.height = atlas.naturalHeight;
            const ctx = sheet.getContext("2d");
            ctx.drawImage(atlas, 0, 0);
            ctx.globalCompositeOperation = "source-in";
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, sheet.width, sheet.height);
            this.tints.set(key, sheet);
        }
        return this.tints.get(key);
    }

    // Center text at integer pixels. Codes 0-255 index the original DOS grid.
    text(value, x, y, color = "#FFFFFF", scale = 1) {
        const { width, height } = Config.FONT_CELL;
        const atlas = this.tintedFont(this.font, color);
        const left = Math.round(x - value.length * width * scale / 2);
        const top = Math.round(y - height * scale / 2);
        for (let i = 0; i < value.length; i++) {
            const code = value.charCodeAt(i) <= 255 ? value.charCodeAt(i) : 63;
            this.ctx.drawImage(atlas, code % 16 * width, Math.floor(code / 16) * height,
                width, height, left + i * width * scale, top, width * scale, height * scale);
        }
    }

    number(value, x, y, color, maxWidth) {
        const { width, height } = Config.DIGIT_CELL;
        const atlas = this.tintedFont(this.digits, color);
        const advance = Math.min(width, maxWidth / value.length);
        const displayHeight = Math.round(height * advance / width);
        const left = x - value.length * advance / 2;
        for (let i = 0; i < value.length; i++) {
            const index = value.charCodeAt(i) - 48; // ':' follows '9'
            const start = Math.round(left + i * advance);
            const end = Math.round(left + (i + 1) * advance);
            this.ctx.drawImage(atlas, index * width, 0, width - 1, height,
                start, Math.round(y - displayHeight / 2), end - start - 1, displayHeight);
        }
    }
    /**
     * Draws an image on the canvas.
     * @param {Image} image - the image that is displayed.
     * @param {number} x - the x-position of the image's top-left corner
     * @param {number} y - the y-position of the image's top-left corner
     * @param {number} width - the width of the image.
     * @param {number} height - the height of the image.
     */
    image(image, x, y, width, height) {
        this.ctx.drawImage(image, x, y, width, height);
    }
};

console.log("renderer.js loaded");
