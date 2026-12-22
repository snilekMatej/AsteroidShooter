import { Config } from "./config.js"

/**
 * Renderer class handles all the drawing operations on the canvas.
 * Provides methods for drawing shapes, text, and images.
 */
export class Renderer {
    // Clip the trim to the dashboard so the opening matches collision geometry.
    cockpitFrame(points, fill, trim) {
        const ctx = this.ctx;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, Config.WIDTH, Config.HEIGHT);
        ctx.moveTo(...points[0]);
        for (const point of points.slice(1)) ctx.lineTo(...point);
        ctx.closePath();
        ctx.clip("evenodd");
        this.clear(fill);
        ctx.beginPath();
        ctx.moveTo(...points[0]);
        for (const point of points.slice(1)) ctx.lineTo(...point);
        ctx.closePath();
        ctx.strokeStyle = trim;
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.restore();
    }
    constructor() {
        this.canvas = document.getElementById("gameCanvas");
        this.ctx = this.canvas.getContext("2d");
        this.canvas.width = Config.WIDTH;
        this.canvas.height = Config.HEIGHT;
        this.canvas.style.width = `${Config.WIDTH * Config.SCALE}px`;
        this.canvas.style.height = `${Config.HEIGHT * Config.SCALE}px`;
        this.ctx.imageSmoothingEnabled = false;
        this.asteroidAtlas = new Image();
        this.asteroidAtlas.src = new URL("../assets/sprites/asteroids_atlas.png", import.meta.url).href;
        this.explosionAtlas = new Image();
        this.explosionAtlas.src = new URL("../assets/sprites/explosions_atlas.png", import.meta.url).href;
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
    /**
     * Draws some text on the canvas.
     * @param {String} text - the text string that is displayed.
     * @param {number} x - the x-position of the left boundary of the text.
     * @param {number} y - the y-position of the base of the text.
     * @param {Color} color - the text color.
     * @param {number} size - the text size.
     * @param {boolean} center - if True, then the x, y position is the centre of the text instead.
     */
    text(text, x, y, color = "white", size = 12, center = false) {
        this.ctx.fillStyle = color;
        this.ctx.font = `${size}px monospace`;
        this.ctx.textAlign = center ? "center" : "left";
        this.ctx.textBaseline = center ? "middle" : "alphabetic";
        this.ctx.fillText(text, x, y);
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
