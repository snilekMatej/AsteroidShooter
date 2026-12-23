import { Profiles } from "./profiles.js";
import { Tutorial } from "./tutorial.js";
import { configChanged } from "./diodes.js";
import { Renderer } from "./renderer.js";
import { Game } from "./game.js";
import { Input } from "./input.js";
import { Menu } from "./menu.js";

const configCheck = fetch(new URL("./config.js", import.meta.url), { cache: "no-store" })
    .then(async response => {
        if (!response.ok) throw new Error(response.statusText);
        return configChanged(await response.arrayBuffer());
    })
    .catch(error => {
        console.warn("Could not verify config.js", error);
        return false;
    });
const renderer = new Renderer();
const canvas = renderer.canvas;
const input = new Input();
let storage;
try { storage = window.localStorage; } catch { /* use the session cache */ }
const profiles = new Profiles(storage);
const menu = new Menu(profiles.current.awards);
function syncProfile() {
    menu.name = profiles.name;
    menu.saved = profiles.current.awards;
    menu.seen = profiles.current.seen;
    menu.message = profiles.unavailable ? "SESSION ONLY - STORAGE UNAVAILABLE" : "";
}
function save() {
    profiles.save();
    syncProfile();
}
syncProfile();

let game = null, loading = true;
async function activate(id, direction) {
    if (game || loading) return;
    const action = menu.activate(id, direction);
    if (action === "clear") {
        profiles.current.awards.clear();
        save();
    }
    if (action === "rename") {
        profiles.select(menu.draft);
        save();
    }
    const practice = action === "tutorial";
    if (!practice && action !== "start") return;
    loading = true;
    canvas.style.cursor = "default";
    const settings = menu.settings;
    try {
        await renderer.loadCockpit(settings.color);
        const Mode = practice ? Tutorial : Game;
        game = new Mode(renderer, settings, input);
        profiles.current.seen = true;
        save();
        const run = game;
        configCheck.then(changed => { run.configChanged = changed; });
        if (!practice) {
            game.highScore = profiles.current.best;
            game.achievements = profiles.current.awards;
            game.onUnlock = save;
        }
        input.update();
    } catch (error) {
        console.error(error);
        menu.message = "ASSETS UNAVAILABLE - RETRY";
    } finally {
        loading = false;
    }
}

function hit(event) {
    const rect = canvas.getBoundingClientRect();
    return menu.hit((event.clientX - rect.left) * canvas.width / rect.width,
        (event.clientY - rect.top) * canvas.height / rect.height);
}
canvas.addEventListener("pointermove", event => {
    if (game || loading) return;
    const id = hit(event);
    canvas.style.cursor = id === undefined ? "default" : "pointer";
    if (id !== undefined) menu.focus = id;
});
canvas.addEventListener("click", event => activate(hit(event)));
window.addEventListener("keydown", event => {
    if (game || loading || event.repeat) return;
    if (menu.page === "name" && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (event.key === "Backspace" || /^[ -~]$/.test(event.key)) {
            if (menu.replaceName) menu.draft = "";
            menu.replaceName = false;
            menu.draft = event.key === "Backspace" ? menu.draft.slice(0,-1)
                : (menu.draft + event.key).slice(0,12);
            event.preventDefault();
            return;
        }
    }
    switch (event.code) {
        case "ArrowUp": menu.move(-1); break;
        case "ArrowDown": menu.move(1); break;
        case "ArrowLeft":
        case "ArrowRight": {
            const step = event.code === "ArrowLeft" ? -1 : 1;
            if (menu.focus in menu.settings) activate(menu.focus, step);
            else menu.move(step);
            break;
        }
        case "Enter":
        case "Space": activate(menu.focus); break;
        case "Escape": activate("cancel"); break;
        default: return;
    }
    event.preventDefault();
});

let lastTime;
function frame(now) {
    const dt = Math.min((now - (lastTime ?? now)) / 1000, .1);
    lastTime = now;
    if (game && game.update(dt) === "menu") {
        if (!(game instanceof Tutorial)) profiles.current.best = game.highScore;
        game = null;
        menu.focus = "start";
    }
    if (game) game.draw();
    else menu.draw(renderer, dt);
    input.update();
    requestAnimationFrame(frame);
}

Promise.all([renderer.font.decode(), renderer.starAtlas.decode()]).then(() => {
    loading = false;
    requestAnimationFrame(frame);
}).catch(error => {
    console.error(error);
    renderer.ctx.fillStyle = "#FF5555";
    renderer.ctx.fillText("Menu assets unavailable. Reload to retry.", 100, 160);
});
