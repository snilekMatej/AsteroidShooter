import { Config } from "./config.js";

// Deep shades of the DOS palette keep the smaller labels readable.
const panelColors = {
    "#FF5555": "#400808",
    "#5555FF": "#000024",
    "#55FF55": "#063606",
    "#FFFF55": "#422A00",
    "#FF55FF": "#360636",
    "#AAAAAA": "#222222"
};

export const muzzles = [[152,267], [308,267]];
const windshield = [
    [97,18],[368,18],[368,37],[386,55],[386,87],[416,117],[443,117],
    [443,178],[421,178],[403,196],[403,304],
    [345,304],[318,267],[298,267],[325,304],[300,304],[282,288],
    [178,288],[160,304],[135,304],[162,267],[142,267],[115,304],
    [66,304],[66,202],[46,182],[17,182],[17,80],[77,80],[97,60]
];

// A projected disk is visible if its center is inside the opening or
// it overlaps an edge. Clamp to the segment to handle angled corners.
export function inWindshield(x, y, radius) {
    let inside = false;
    let [ax, ay] = windshield[windshield.length - 1];
    for (const [bx, by] of windshield) {
        const dx = bx - ax;
        const dy = by - ay;
        const t = Math.max(0, Math.min(1, ((x-ax)*dx + (y-ay)*dy) / (dx*dx + dy*dy)));
        if ((x-ax-t*dx)**2 + (y-ay-t*dy)**2 < radius**2) return true;
        if ((ay > y) !== (by > y) && x < ax + (y-ay)*dx/dy) inside = !inside;
        ax = bx;
        ay = by;
    }
    return inside;
}

export function drawCockpit(r, game) {
    const trim = game.settings.color ?? Config.SHIP_COLORS[0];
    const dark = panelColors[trim] ?? "#101426";
    const text = (value, x, y, size) => r.text(String(value), x, y, trim, size, true);
    const number = (value, x, y, width) =>
        text(value, x, y, Math.min(18, Math.floor(width / (0.62 * String(value).length))));

    r.cockpitFrame(windshield, dark, trim);
    r.rect(13, 14, 81, 4, trim);
    r.rect(13, 14, 4, 65, trim);
    const clock = seconds => String(Math.floor(seconds)).padStart(2, "0");
    text("TIME", 55, 30, 12);
    text(clock(game.elapsedTime / 60) + ":" + clock(game.elapsedTime % 60), 55, 53, 17);

    r.rect(364, 0, 4, 36, trim);
    r.rect(384, 54, 76, 4, trim);
    text("SCORE", 414, 12, 12);
    number(Math.floor(game.score), 414, 32, 78);
    number(Math.floor(game.highScore), 423, 75, 66);
    text("BEST", 436, 98, 12);

    r.rect(0, 182, 44, 4, trim);
    r.rect(0, 249, 64, 4, trim);
    text("KILLS", 30, 203, 14);
    number(game.asteroidsDestoryed, 30, 227, 54);
    text("SPEED", 30, 266, 14);
    number(Math.floor(game.speed), 30, 289, 54);

    for (const [x, y] of muzzles) {
        const direction = Math.sign(x - 230);
        for (let i = 0; i < 5; i++) {
            const cx = x + direction * (2 + 5*i);
            r.rect(cx-6, y+1+i*7, 12, 4, i % 2 ? "#9195a2" : "#c5e74a");
        }
    }
    text("AMMO", 201, 299, 11);
    number(game.ammo === Infinity ? "\u221e" : game.ammo, 201, 312, 42);
    text("REFILL", 256, 299, 11);
    const progress = game.ammo === game.settings.ammo ? 1 : game.ammoTimer / Config.AMMO_REGEN_INTERVAL;
    for (let i = 0; i < 5; i++) {
        const active = game.settings.ammo > 0 && progress * 5 >= i + 1;
        r.rect(232 + i*10, 307, 8, 10, active ? "#c5e74a" : "#532437");
    }

    r.rect(422, 178, 38, 4, trim);
    text("HULL", 433, 197, 12);
    for (let i = 0; i < 10; i++) {
        const color = i < game.health ? "#88ff88" : i < game.settings.health ? "#b43f43" : "#383e53";
        r.rect(418, 307 - i * 11, 30, 9, color);
    }
}

// Frame 0 flashes, 1-4 ignite, 5-11 repeat.
export function fireFrame(seconds) {
    const step = Math.floor(seconds / (Config.FIRE_FRAME_MULTIPLIER * Config.EXPLOSION_FRAME_DURATION) + 1e-9);
    return step < 5 ? step : 5 + (step - 5) % 7;
}

export function drawFire(r, frame) {
    if (!frame) return;
    const growth = Math.min(1, frame / 4);
    const phase = frame * 2 * Math.PI / 7;
    const colors = ["#b42d20", "#ff6922", "#ffbd32", "#fff4a8"];
    // Nested pixel bands share one broad base below the menu prompts.
    for (let layer = 0; layer < colors.length; layer++) {
        const height = growth * (68 - layer * 13);
        const width = growth * (112 - layer * 22);
        for (let y = 0; y < height; y += 4) {
            const t = y / height;
            const sway = 15 * t * Math.sin(phase + y / 12);
            const radius = width * (1 - t) * (1 + 0.13 * Math.sin(phase + y / 6));
            const left = Math.round((230 + sway - radius) / 4) * 4;
            const right = Math.round((230 + sway + radius) / 4) * 4;
            r.rect(left, 316 - y, Math.max(4, right - left), 4, colors[layer]);
        }
    }
}
