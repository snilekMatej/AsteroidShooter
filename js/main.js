import { Renderer } from "./renderer.js";
import { Game } from "./game.js";
import { Input } from "./input.js";
import { Config, menuSettings } from "./config.js";

const menu = document.getElementById("menu");
for (const [name, choices] of Object.entries(Config.MENU)) {
    const select = menu.elements.namedItem(name);
    for (const label of Object.keys(choices)) select.add(new Option(label, label));
}
const renderer = new Renderer();
const input = new Input();
let highScore = 0;
const start = menu.querySelector("button");
menu.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (start.disabled) return;
    const settings = menuSettings(Object.fromEntries(new FormData(menu)));
    start.disabled = true;
    try {
        await renderer.loadCockpit(settings.color);
    } catch (error) {
        console.error(error);
        start.textContent = "Assets unavailable - Retry";
        return;
    } finally {
        start.disabled = false;
    }
    start.textContent = "START GAME";
    input.update();
    const game = new Game(renderer, settings, input);
    game.highScore = highScore;
    menu.hidden = true;
    renderer.canvas.hidden = false;

    let lastTime = performance.now();
    function gameLoop(currentTime) {
        const deltaTime = Math.min((currentTime - lastTime) / 1000, 0.1);
        lastTime = currentTime;
        if (game.update(deltaTime) === "menu") {
            highScore = game.highScore;
            renderer.canvas.hidden = true;
            menu.hidden = false;
            menu.focus();
            return;
        }
        game.draw();
        game.input.update();
        requestAnimationFrame(gameLoop);
    }
    requestAnimationFrame(gameLoop);
});
