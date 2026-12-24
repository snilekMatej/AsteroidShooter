import { Profiles, anonymous } from "./profiles.js";
import { Leaderboard } from "./leaderboard.js";
import { Tutorial } from "./tutorial.js";
import { configChanged } from "./diodes.js";
import { Renderer } from "./renderer.js";
import { Game } from "./game.js";
import { Input } from "./input.js";
import { Menu } from "./menu.js";
import { Sounds } from "./sounds.js";
import { Preferences, sliderX, sliderWidth } from "./preferences.js";
import { Music } from "./music.js";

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
const sounds = new Sounds();
const music = new Music();
// Browser audio can require a click, tap or keypress before the menu is audible.
function unlockAudio() {
    if (!game?.paused && sounds.context?.state !== "running") sounds.unlock();
}
window.addEventListener("pointerdown", unlockAudio);
window.addEventListener("keydown", unlockAudio);
let storage;
try { storage = window.localStorage; } catch { /* use the session cache */ }
const profiles = new Profiles(storage);
const menu = new Menu(profiles.current.awards);
menu.board = new Leaderboard(storage);
const prefs = menu.prefs = new Preferences(storage, profiles.name);
input.bindings = prefs.bindings;
function applyAudio() {
    music.setVolume(prefs.muted ? 0 : prefs.music / 100);
    sounds.setVolume(prefs.sound / 100);
}
applyAudio();
function syncProfile() {
    menu.name = profiles.name;
    menu.best = profiles.current.best;
    menu.stats = profiles.current;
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
let tutorialTimer;
function cancelTutorialHold() {
    clearTimeout(tutorialTimer);
    tutorialTimer = undefined;
}
window.addEventListener("keyup", event => {
    if (event.code === "KeyT") cancelTutorialHold();
});
window.addEventListener("blur", cancelTutorialHold);
async function activate(id, direction) {
    if (loading || (game && menu.page !== "quit")) return;
    cancelTutorialHold();
    const action = menu.activate(id, direction);
    if (action === "leaveGame") {
        saveBest();
        sounds.stop();
        game.togglePause();
        game = null;
        input.update();
        return;
    }
    if (action === "stayPaused") {
        canvas.style.cursor = "default";
        return;
    }
    if (action === "refresh") menu.board.refresh(profiles.name,profiles.current);
    if (action === "clearAll") {
        profiles.resetAll();
        menu.board.local.delete(profiles.name);
        syncProfile();
    }
    if (action === "clearBest") {
        profiles.current.best = 0;
        save();
    }
    if (id === "music" || id === "mute" || id === "sound") applyAudio();
    if (action === "fullscreen") {
        try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
        } catch { prefs.notice = "FULLSCREEN UNAVAILABLE"; }
        return;
    }
    if (action === "clear") {
        profiles.current.awards.clear();
        save();
    }
    if (action === "rename") {
        profiles.select(menu.draft);
        prefs.selectPlayer(profiles.name);
        save();
    }
    const practice = action === "tutorial";
    if (!practice && action !== "start") return;
    loading = true;
    canvas.style.cursor = "default";
    const settings = menu.settings;
    try {
        await Promise.all([sounds.enable(), renderer.loadCockpit(settings.color)]);
        const Mode = practice ? Tutorial : Game;
        game = new Mode(renderer, settings, input);
        game.sounds = sounds;
        profiles.current.seen = true;
        if (!practice) profiles.current.gamesPlayed++;
        save();
        const run = game;
        configCheck.then(changed => { run.configChanged = changed; });
        if (!practice) {
            game.highScore = profiles.current.best;
            game.achievements = profiles.current.awards;
            if (profiles.name !== anonymous) game.onUnlock = save;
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
let slider;
function slide(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * canvas.width / rect.width;
    prefs.setVolume(slider, 100*(x-sliderX)/sliderWidth);
    applyAudio();
}
canvas.addEventListener("pointerdown", event => {
    if (game || loading || event.button !== 0) return;
    const id = hit(event);
    if (id !== "music" && id !== "sound") return;
    slider = menu.focus = id;
    canvas.setPointerCapture(event.pointerId);
    slide(event);
});
canvas.addEventListener("lostpointercapture", () => { slider = null; });
canvas.addEventListener("pointermove", event => {
    if (slider) return slide(event);
    if (loading || (game && menu.page !== "quit")) return;
    const id = hit(event);
    canvas.style.cursor = id === undefined ? "default" : "pointer";
    if (id !== undefined && !prefs.capture) menu.focus = id;
});
canvas.addEventListener("click", event => {
    const id = hit(event);
    if (id !== "music" && id !== "sound") activate(id);
});
// Capture before Input so Shift+M cannot also trigger a pilot's custom M action.
window.addEventListener("keydown", event => {
    if (!game || loading || !prefs.musicShortcut(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    unlockAudio();
    prefs.toggleMusic();
    applyAudio();
}, true);
window.addEventListener("keydown", event => {
    if (loading) return;
    if (game && menu.page !== "quit") {
        if (game.paused && event.code === "Escape") {
            event.preventDefault();
            if (!event.repeat) menu.activate("quit");
        } else if (event.code === input.bindings.KeyP && !event.ctrlKey && !event.altKey && !event.metaKey) {
            event.preventDefault();
            if (!event.repeat) {
                game.togglePause();
                lastTime = undefined;
            }
        }
        return;
    }
    if (prefs.capture) {
        event.preventDefault();
        if (!event.repeat) prefs.bind(event.code);
        return;
    }
    const shortcut = menu.shortcut(event);
    if (shortcut) {
        event.preventDefault();
        if (shortcut === "tutorial") {
            tutorialTimer = setTimeout(() => {
                if (menu.page === "main" && !document.hidden) activate("tutorial");
            }, 3000);
        } else activate(shortcut);
        return;
    }
    const sliderFocused = menu.focus === "music" || menu.focus === "sound";
    if (event.repeat && !(sliderFocused && ["ArrowLeft","ArrowRight"].includes(event.code))) return;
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
            if (sliderFocused || menu.focus in menu.settings) activate(menu.focus, step);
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

function saveBest() {
    if (!game || game instanceof Tutorial) return;
    profiles.recordRun(game);
    menu.board.refresh(profiles.name,profiles.current,true);
    syncProfile();
}
window.addEventListener("pagehide", saveBest);
document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        cancelTutorialHold();
        saveBest();
    }
});

let lastTime;
function frame(now) {
    const dt = Math.min((now - (lastTime ?? now)) / 1000, .1);
    lastTime = now;
    const wasAlive = game?.alive;
    const returning = game && game.update(dt) === "menu";
    if (wasAlive && !game.alive) saveBest();
    if (wasAlive === false && game.alive && !(game instanceof Tutorial)) {
        profiles.current.gamesPlayed++;
        save();
    }
    if (returning) {
        sounds.stop();
        game = null;
        menu.focus = "start";
    }
    music.update(sounds.context, game);
    if (game) {
        game.draw();
        if (menu.page === "quit") menu.drawQuit(renderer);
        else if (game.paused) game.drawPause();
    } else menu.draw(renderer, dt);
    input.update();
    requestAnimationFrame(frame);
}

Promise.all([renderer.font.decode(), renderer.starAtlas.decode(),
    renderer.logo.decode().catch(() => { renderer.logo = null; })]).then(() => {
    loading = false;
    requestAnimationFrame(frame);
}).catch(error => {
    console.error(error);
    renderer.ctx.fillStyle = "#FF5555";
    renderer.ctx.fillText("Menu assets unavailable. Reload to retry.", 100, 160);
});
