import { Config } from "./config.js"

export class Renderer {
    constructor() {
        this.canvas = document.getElementById("gameCanvas");
        this.ctx = this.canvas.getContext("2d");
        this.canvas.width = Config.WIDTH;
        this.canvas.height = Config.HEIGHT;
        this.canvas.style.width = `${Config.WIDTH * Config.SCALE}px`;
        this.canvas.style.height = `${Config.HEIGHT * Config.SCALE}px`;
        this.ctx.imageSmoothingEnabled = false;
    }
    clear(color = Config.BACKGROUND_COLOR) {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    rect(x, y, width, height, color) {
        this.ctx.fillStyle = color;
        this.ctx.fillRect(x, y, width, height)
    }
    circle(x, y, radius, color) {
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);
        this.ctx.fill();
    }
    line(x1, y1, x2, y2, color, width = 1) {
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = width;
        this.ctx.beginPath();
        this.ctx.moveTo(x1, y1);
        this.ctx.lineTo(x2, y2);
        this.ctx.stroke();
    }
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
    text(text, x, y, color = "white", size = 12, center = false) {
        this.ctx.fillStyle = color;
        this.ctx.font = `${size}px monospace`;
        this.ctx.textAlign = center ? "center" : "left";
        this.ctx.textBaseline = center ? "middle" : "alphabetic";
        this.ctx.fillText(text, x, y);
    }
    image(image, x, y, width, height) {
        this.ctx.drawImage(image, x, y, width, height);
    }
    imageAtCenter(image, x, y, width, height) {
        this.image(image, x - width / 2, y - height / 2, width, height);
    }
};

console.log("renderer.js loaded");