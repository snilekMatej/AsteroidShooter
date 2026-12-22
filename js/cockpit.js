import { Config } from "./config.js";

// Native 460 x 320 pixels. The six colors share one windshield and gun geometry.
// The painted barrel axis passes through these two points on the left gun.
// Shift each row toward the sight line while leaving the base bolted down.
const mount = [129, 266];
const tip = [174, 212];
const slope = (Config.WIDTH / 2 - mount[0]) / (mount[1] - Config.HEIGHT / 2);
const correction = slope - (tip[0] - mount[0]) / (mount[1] - tip[1]);

function barrelShift(y) {
    return Math.max(0, Math.round((mount[1] - y) * correction));
}

function alignGun([x, y]) {
    const shift = barrelShift(y);
    return [x < Config.WIDTH / 2 ? x + shift : x - shift, y];
}

export const muzzles = [tip, [Config.WIDTH - tip[0], tip[1]]].map(alignGun);

// Build the overlay once on ship selection. Integer offsets preserve pixel edges.
export function alignCockpit(image) {
    const canvas = document.createElement("canvas");
    canvas.width = Config.WIDTH;
    canvas.height = Config.HEIGHT;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const left = 105, right = 184;
    const width = right - left;
    const barrels = [[left, 1], [Config.WIDTH - right, -1]];
    for (let y = 208; y < mount[1]; y++) {
        const shift = barrelShift(y);
        if (!shift) continue;
        for (const [x, direction] of barrels) {
            ctx.clearRect(x, y, width, 1);
            ctx.drawImage(image, x, y, width, 1, x + direction * shift, y, width, 1);
        }
    }
    return canvas;
}

// Build a second overlay once, preserving the muzzle vents and black outline.
export function heatedCockpit(cold) {
    const hot = document.createElement("canvas");
    hot.width = cold.width;
    hot.height = cold.height;
    const ctx = hot.getContext("2d");
    ctx.drawImage(cold, 0, 0);
    for (const [cx, cy] of muzzles) {
        const direction = cx < Config.WIDTH / 2 ? 1 : -1;
        const left = cx - 18;
        const top = cy - 4;
        const { data, width } = ctx.getImageData(left, top, 36, 20);
        for (let i = 0; i < data.length; i += 4) {
            const x = left + (i / 4) % width;
            const y = top + Math.floor(i / (4 * width));
            // Stop at the diagonal seam between the vented cap and barrel.
            if (y - cy - direction * (x - cx) > 15) continue;
            const shade = data[i];
            if (!shade || shade !== data[i + 1] || shade !== data[i + 2]) continue;
            ctx.fillStyle = shade < 170 ? Config.MUZZLE_SHADOW : Config.MUZZLE_HIGHLIGHT;
            ctx.fillRect(x, y, 1, 1);
        }
    }
    return hot;
}

const leftGun = [
    [163,280],[156,269],[169,236],[180,225],[182,215],[174,208],
    [166,211],[156,224],[146,224],[108,261],[106,265]
].map(alignGun);
const rightGun = leftGun.map(([x, y]) => [Config.WIDTH - x, y]).reverse();
const windshield = [
    [105,20],[355,20],[361,26],[361,42],[377,58],[377,83],[398,104],
    [428,104],[435,111],[435,124],[431,126],[431,134],[435,136],
    [435,158],[424,175],[410,175],[388,197],[388,251],
    [367,272], ...rightGun, [290,280],[280,271],[180,271],[170,280],
    ...leftGun, [93,272],[72,251],[72,197],[49,175],[36,175],
    [25,160],[25,153],[29,150],[29,143],[25,140],[25,118],
    [29,116],[29,108],[25,105],[25,86],[33,79],[77,79],[98,58],[98,26]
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
    const empty = game.settings.ammo > 0 && game.ammo === 0;
    r.image(empty ? r.hotCockpit : r.cockpit, 0, 0, Config.WIDTH, Config.HEIGHT);
    const label = (name, x, y) => r.text(name, x, y, "#FFFFFF");
    const number = (value, x, y, width) => r.number(String(value), x, y, game.settings.color, width);

    const clock = seconds => String(Math.floor(seconds)).padStart(2, "0");
    label("TIME", 53, 32);
    number(clock(game.elapsedTime / 60) + ":" + clock(game.elapsedTime % 60), 53, 49, 62);
    label("SCORE", 412, 27);
    number(Math.floor(game.score), 418, 43, 60);
    r.rect(391, 55, 53, 1, Config.GAUGE_EMPTY);
    number(Math.floor(game.highScore), 418, 68, 60);
    label("BEST", 426, 83);

    label("KILLS", 34, 207);
    number(game.asteroidsDestoryed, 34, 223, 40);
    label("SPEED", 34, 263);
    number(Math.floor(game.speed), 34, 283, 40);

    label("AMMO", 230, 293);
    const capacity = game.settings.ammo;
    const slots = Number.isFinite(capacity) && capacity > 0 ? capacity : Config.AMMO_DISPLAY_DEFAULT;
    const pitch = Math.floor(100 / slots);
    for (let i = 0; i < slots; i++) {
        const x = 230 - Math.floor(slots * pitch / 2) + i * pitch;
        r.rect(x, 301, pitch - 1, 8, i < game.ammo ? Config.GAUGE_ON : Config.GAUGE_EMPTY);
    }

    label("HULL", 430, 206);
    for (let i = 0; i < Config.HULL_SEGMENTS; i++) {
        const color = i < game.health ? Config.GAUGE_ON
            : i < game.settings.health ? Config.GAUGE_DAMAGE : Config.GAUGE_EMPTY;
        r.rect(418, 288 - i * 8, 24, 6, color);
    }

    // Follow the three slanted pixel rows of each cell, filling from the base.
    const progress = capacity === 0 ? 0 : game.ammo === capacity ? 1
        : game.ammoTimer / Config.AMMO_REGEN_INTERVAL;
    const lit = Math.floor(progress * Config.CHARGE_SEGMENTS);
    for (let i = 0; i < lit; i++) {
        for (let j = 0; j < 3; j++) {
            const offset = (Config.CHARGE_SEGMENTS - 1 - i) * 4 + j;
            const x = 147 - Math.round(offset * 0.94) + barrelShift(230 + offset);
            r.rect(x, 230 + offset, 7, 1, Config.GAUGE_ON);
            r.rect(Config.WIDTH - x - 7, 230 + offset, 7, 1, Config.GAUGE_ON);
        }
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
