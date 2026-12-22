import { awards, configChanged } from "./diodes.js";
import { Renderer } from "./renderer.js";
import { Game } from "./game.js";
import { Input } from "./input.js";
import { Config, menuSettings } from "./config.js";

const menu = document.getElementById("menu");
const configCheck = fetch(new URL("./config.js", import.meta.url), { cache: "no-store" })
    .then(async response => {
        if (!response.ok) throw new Error(response.statusText);
        return configChanged(await response.arrayBuffer());
    })
    .catch(error => {
        console.warn("Could not verify config.js", error);
        return false;
    });
for (const [name, choices] of Object.entries(Config.MENU)) {
    const select = menu.elements.namedItem(name);
    for (const label of Object.keys(choices)) select.add(new Option(label, label));
}
const key = "asteroidShooter.achievements.v1";
const status = document.querySelector("#saveStatus");
const saved = new Set();
function refresh() {
    document.querySelector("#count").textContent = saved.size + "/" + awards.length;
    document.querySelector("#awards").replaceChildren(...awards.map((name, i) => {
        const item = document.createElement("li");
        const done = saved.has(i);
        item.classList.toggle("earned", done);
        item.textContent = (i + 1).toString(16).toUpperCase() + "  " + (done ? "[X] " : "[ ] ") + name;
        return item;
    }));
}
function save() {
    try {
        localStorage.setItem(key, JSON.stringify([...saved]));
        status.textContent = "";
    } catch {
        status.textContent = "Session only";
    }
    refresh();
}
try {
    for (const id of JSON.parse(localStorage.getItem(key) || "[]")) {
        if (Number.isInteger(id) && awards[id]) saved.add(id);
    }
} catch {
    status.textContent = "Could not load saved achievements";
}
refresh();
document.querySelector("#reset").addEventListener("click", () => {
    if (!confirm("Clear all saved achievements on this browser?")) return;
    saved.clear();
    save();
});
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
    configCheck.then(changed => { game.configChanged = changed; });
    game.highScore = highScore;
    game.achievements = saved;
    game.onUnlock = save;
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
