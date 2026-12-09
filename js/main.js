import "./config.js";
import "./math.js";
import "./input.js";
import "./asteroid.js";
import "./renderer.js";
import "./game.js";

import { Config } from "./config.js"; // REMOVE?
import { Renderer } from "./renderer.js";
import { Game } from "./game.js";

const renderer = new Renderer();
const game = new Game(renderer);

let lastTime = performance.now();
let totalTime = 0;

/**
 * ???
 * @param {number} currentTime - the time since the last page reload
 */
function gameLoop(currentTime) {
    const deltaTime = Math.min((currentTime - lastTime) / 1000, 0.1);
    lastTime = currentTime;
    totalTime += deltaTime;
    game.update(deltaTime);
    game.draw();
    // TEMPI
    renderer.text(`TIME: ${totalTime.toFixed(2)}`, 10, 310);
    
    game.input.update();
    requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);

console.log("main.js loaded");