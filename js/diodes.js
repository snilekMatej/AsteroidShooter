import { Config } from "./config.js";

export const awards = [
    "Score 5,000", "Score 20,000", "Score 100,000", "Destroy 10 asteroids",
    "Destroy 50 asteroids", "Survive 2 minutes", "Survive 5 minutes",
    "Survive 7 minutes on Hard", "60 seconds without firing",
    "5 minutes without a hit", "5 minutes at one hull", "Find 10 sky landmarks",
    "All twelve in one run"
];

// Update this fingerprint when shipping a new stock config.js.
const stockConfig = "ff77625c554bb05f1b44fe26d3d841ecfea4da69d64a20e15d52351d1def710b";
export async function configChanged(bytes, subtle = globalThis.crypto.subtle) {
    const digest = new Uint8Array(await subtle.digest("SHA-256", bytes));
    return Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("") !== stockConfig;
}
const blink = (time, period, on = period / 2) => time >= 0 && time % period < on;

export function instruments(game, restarted) {
    return {
        restarted,
        run: new Set(), found: new Set(), lastShot: -Infinity, hit: 0,
        oneSince: game.health === 1 ? 0 : null, hot: false, kill: -Infinity,
        speed: -Infinity, bonus: -Infinity, award: -Infinity, discovery: -Infinity,
        star: -Infinity, lock: null, auto: null, rockScore: 0, best: false
    };
}

function observe(game, d, t) {
    const limit = Config.STAR_AIM_RADIUS / Config.FOCAL_LENGTH;
    let closest = limit ** 2, id = null;
    for (const star of game.stars) {
        if (star.x <= 0) continue;
        const distance = (star.y ** 2 + star.z ** 2) / star.x ** 2;
        if (distance <= closest) {
            closest = distance;
            id = star.id;
        }
    }
    if (id !== null) d.star = t;
    if (id !== d.lock) {
        d.lock = id;
        d.since = t;
    }
    if (Config.SKY_TARGETS.includes(id) && !d.found.has(id) && t - d.since >= Config.STAR_HOLD) {
        d.found.add(id);
        d.discovery = t;
    }
}

export function updateInstruments(game) {
    const d = game.panel, t = game.elapsedTime;
    observe(game, d, t);
    if (game.health !== 1) d.oneSince = null;
    else if (d.oneSince === null) d.oneSince = t;
    const earned = [game.score >= 5000, game.score >= 20000, game.score >= 100000,
        game.asteroidsDestoryed >= 10, game.asteroidsDestoryed >= 50,
        t >= 120, t >= 300, t >= 420 && game.settings.difficulty === "Hard",
        t - Math.max(0, d.lastShot) >= 60, t - d.hit >= 300,
        d.oneSince !== null && t - d.oneSince >= 300, d.found.size >= 10];
    earned.forEach((yes, i) => { if (yes) d.run.add(i); });
    if (d.run.size === 12) d.run.add(12);
    for (const i of d.run) {
        if (game.achievements.has(i)) continue;
        game.achievements.add(i);
        d.award = t;
        game.onUnlock?.(game.achievements);
    }
}

export function lights(game) {
    const d = game.panel, t = game.elapsedTime + game.deathTime;
    const { ammo, health, settings, alive } = game;
    const target = game.target();
    const imminent = alive && game.asteroids.some(a => a.health > 0 &&
        a.x <= Config.COLISION_DEPTH + game.speed * Config.IMPACT_WARNING &&
        game.isVisible({ ...a, x: Config.COLISION_DEPTH }));
    const ratio = health / settings.health;
    const warning = health === 0 || (health === 1 ? blink(t, .1)
        : ratio < .25 ? blink(t, .3) : ratio < .5 && blink(t, 1, .1));
    const starAge = t - d.star;
    const left = [
        game.ammoTimer < .2, ammo === settings.ammo, ammo < 3, !ammo && settings.ammo > 0,
        t - d.kill < .5, t - d.speed < .5, d.lastShot === -Infinity && blink(t, 1),
        !!target, target?.health > ammo, !d.hot && blink(t, 1.2),
        t - d.kill < 5 && blink(t - d.kill, .4), alive && (!imminent || blink(t, .14))
    ];
    const right = [
        t - d.award < 2 && blink(t - d.award, .2), d.best,
        d.auto !== null && alive && blink(t - d.auto, 1, .07),
        health === Infinity, ammo === Infinity, game.configChanged === true,
        starAge < .3 || blink(Number.isFinite(starAge) ? starAge : t, 2.38, .05),
        d.rockScore <= game.score - d.rockScore || blink(t, .5),
        health === settings.health, warning, t - d.bonus < 2, d.restarted
    ];
    const top = awards.map((_, i) => d.run.has(i) || (i === 11 && t - d.discovery < .7));
    return [left, right, top];
}

export function drawDiodes(r, game) {
    const current = lights(game);
    current.forEach((panel, bank) => panel.forEach((on, i) => {
        if (bank === 2) {
            if (on || game.achievements.has(i)) {
                r.rect(180 + 8*i, 6, 4, 4, on ? "#FFFF55" : "#FF5555");
            }
            return;
        }
        if (!on) return;
        const x = (bank ? 335 : 81) + 8*(i % 6);
        const y = 296 + 8*Math.floor(i / 6);
        const red = bank === 0 ? [3,8,11].includes(i) : bank === 1 && i === 5;
        r.rect(x, y, 4, 4, red ? "#AA0000" : "#AA5500");
        r.rect(x, y, 4, 2, red ? "#FF5555" : "#FFFF55");
    }));
}
