import test from "node:test";
import assert from "node:assert/strict";
import { Game } from "../js/game.js";
import { Asteroid } from "../js/asteroid.js";
import { Config, menuSettings } from "../js/config.js";

function setup(options = {}) {
    const input = { isKeyDown: () => false, wasPressed: () => false };
    const game = new Game(null, { ammo: 10, health: 3, difficulty: "Normal", ...options }, input);
    game.asteroids = [];
    game.spawnTimer = 1;
    return game;
}

function impact(game) {
    game.asteroids.push(new Asteroid(31, 0, 0, 1));
    game.update(0.01);
}

for (const health of [1, 3, 5, 10, Infinity]) {
    test(`one-HP impacts with hull ${health}`, () => {
        const game = setup({ health });
        for (let i = 1; i <= Math.min(health, 12); i++) {
            impact(game);
            assert.equal(game.health, health - i);
            assert.equal(game.alive, i < health);
            assert.equal(game.asteroids.length, 0);
            assert.equal(game.asteroidsDestoryed, 0);
        }
    });
}

test("fast crossings hit, offscreen and exploding rocks do not", () => {
    const game = setup();
    game.speed = 900;
    game.asteroids = [new Asteroid(50, 0, 0, 1), new Asteroid(50, 500, 0, 1), new Asteroid(50, 0, 0, 0)];
    game.update(0.1);
    assert.equal(game.health, 2);
});

for (const ammo of [10, 15, 20, Infinity, 0, 3, 5]) {
    test(`ammo capacity and regeneration at ${ammo}`, () => {
        const game = setup({ ammo });
        game.shoot();
        assert.equal(game.ammo, Math.max(0, ammo - 1));
        assert.equal(game.laserTimer > 0, ammo !== 0);
        game.handleAmmo(Config.AMMO_REGEN_INTERVAL);
        assert.equal(game.ammo, ammo);
        game.rewardAsteroid(new Asteroid(100, 0, 0, 3));
        assert.equal(game.ammo, ammo);
    });
}

test("nearest target takes damage and rewards a kill only once", () => {
    const game = setup();
    const near = new Asteroid(100, 0, 0, 2);
    const far = new Asteroid(300, 0, 0, 2);
    game.asteroids = [far, near];
    game.shoot();
    assert.equal(game.score, 0);
    game.shoot();
    assert.ok(game.score > 0);
    game.shoot();
    assert.equal(far.health, 1);
    assert.equal(game.asteroidsDestoryed, 1);
});

test("death freezes score and R restores settings while retaining high score", () => {
    const game = setup({ health: 1, ammo: 5 });
    game.update(0.1);
    game.shoot();
    impact(game);
    const best = game.score;
    assert.ok(best > 0);
    game.update(0.1);
    assert.equal(game.score, best);
    game.input.wasPressed = key => key === "KeyR";
    game.update(0.1);
    assert.equal(game.alive, false);
    game.update(0.8);
    assert.equal(game.highScore, best);
    assert.equal(game.score, 0);
    assert.equal(game.ammo, 5);
    assert.equal(game.health, 1);
    assert.ok(game.alive);
    assert.equal(game.asteroids.length, Config.INITIAL_ASTEROIDS);
});

test("hard mode keeps accelerating faster late in a run", () => {
    const normal = setup();
    const hard = setup({ difficulty: "Hard" });
    for (const game of [normal, hard]) {
        game.elapsedTime = Config.PEAK_ACCELERATION_TIME * 3;
        game.handleDifficulty(0.1);
    }
    assert.ok(hard.speed > normal.speed);
});

import { drawCockpit, fireFrame, muzzles } from "../js/cockpit.js";

test("both laser origins sit on the line from their mount to the crosshair", () => {
    for (const [i, mountX] of [129, 331].entries()) {
        const [x, y] = muzzles[i];
        const expectedX = 230 + (mountX - 230) * (y - 160) / (266 - 160);
        assert.ok(Math.abs(x - expectedX) <= 0.5);
    }
});

test("fire plays 12 ignition frames once then repeats 10 frames at 1.5x", () => {
    const png = readFileSync(new URL("../assets/sprites/flames_atlas.png", import.meta.url));
    assert.equal(png.readUInt32BE(16), 920);
    assert.equal(png.readUInt32BE(20), 3840);
    const calls = [];
    const renderer = Object.assign(Object.create(Renderer.prototype), {
        flamesAtlas: png, ctx: { drawImage: (...args) => { if (args[0] === png) calls.push(args); } }
    });
    for (let i = 0; i < 33; i++) {
        renderer.fire(fireFrame(i * 0.16 / 1.5));
        const x = i < 12 ? 0 : 460;
        const y = 320 * (i < 12 ? i : (i - 12) % 10);
        assert.deepEqual(calls.shift(), [png, x, y, 460, 320, 0, 0, 460, 320]);
    }
});

test("17 fixed cockpit explosions play four frames each and finish on frame 20", () => {
    const sprite = readFileSync(new URL("../assets/sprites/small_explosion_animation.png", import.meta.url));
    assert.equal(sprite.readUInt32BE(16), 256);
    assert.equal(sprite.readUInt32BE(20), 64);
    const starts = [2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1];
    const positions = [];
    const renderer = Object.assign(Object.create(Renderer.prototype), { smallExplosion: sprite });
    for (let step = 0; step < 34; step++) {
        const frames = [[], [], [], []];
        renderer.ctx = { drawImage(image, sx, sy, w, h, x, y) {
            if (image === sprite) frames[sx / 64].push([x, y]);
        }};
        renderer.fire(fireFrame(step * Config.FIRE_FRAME_DURATION));
        assert.equal(frames[0].length, starts[step] ?? 0);
        positions.push(frames[0]);
        for (let age = 1; age < 4; age++) {
            assert.deepEqual(frames[age], positions[step - age] ?? []);
        }
    }
});

test("braking is constant and menu can interrupt it after one second", () => {
    for (const speed of [300, 600]) {
        const game = setup({ health: 1 });
        impact(game);
        game.speed = speed;
        game.input.wasPressed = key => key === "Space";
        assert.equal(game.update(0.5), undefined);
        assert.equal(game.update(0.5), "menu");
        assert.equal(game.speed, speed / 2);
        game.update(1);
        assert.equal(game.speed, 0);
        game.update(4);
        assert.equal(game.speed, 0);
    }
});

test("unlimited hull fills all ten segments and death shows delayed commands", () => {
    const game = setup({ health: Infinity });
    const calls = [];
    game.renderer = new Proxy({}, { get: (_, method) => (...args) => calls.push([method, ...args]) });
    game.draw();
    assert.equal(calls.filter(call => call[0] === "rect" && call[1] === 418 && call.includes(Config.GAUGE_ON)).length, 10);
    game.health = 1;
    impact(game);
    game.draw();
    assert.ok(calls.some(call => call[0] === "clear" && call[1] === "#fff"));
    const hasMenu = () => calls.some(call => call.includes("Press SPACE to go to menu"));
    assert.ok(!hasMenu());
    game.update(1);
    game.draw();
    assert.ok(hasMenu());
});

test("damage uses remaining HP and a surviving impact still explodes", () => {
    const game = setup();
    game.asteroids.push(new Asteroid(31, 0, 0, 3));
    game.shoot();
    game.update(0.01);
    assert.equal(game.health, 1);
    assert.ok(game.alive);
    const frames = [];
    game.renderer = new Proxy({}, { get: () => () => {} });
    game.drawExplosion = (x, y, radius, frame) => frames.push([x, y, frame]);
    game.draw();
    game.update(0.08);
    game.draw();
    game.update(0.33);
    game.draw();
    assert.deepEqual(frames, [[230,160,0], [230,160,1]]);
    assert.equal(game.asteroidsDestoryed, 0);
});

test("three HP destroys three hull and simultaneous impacts each explode", () => {
    const game = setup();
    game.asteroids.push(new Asteroid(31, 0, 0, 3));
    game.update(0.01);
    assert.equal(game.health, 0);
    assert.equal(game.alive, false);
    assert.equal(game.impacts.length, 1);
    game.restart();
    game.asteroids = [new Asteroid(31, 5, 0, 2), new Asteroid(31, -5, 0, 3)];
    game.update(0.01);
    assert.equal(game.health, 0);
    assert.equal(game.impacts.length, 2);
    game.restart();
    assert.equal(game.impacts.length, 0);
});

test("cockpit uses each ship color and fills the vertical hull from below", () => {
    const backgrounds = new Set();
    for (const color of Config.SHIP_COLORS) {
        const game = setup({ color, health: 5 });
        game.health = 3;
        const bars = [];
        const labels = [];
        drawCockpit({
            text(value, x, y, ink) {
                assert.equal(ink, "#FFFFFF");
                labels.push(value);
            },
            number(value, x, y, ink) { assert.equal(ink, color); },
            cockpit: color,
            image(sprite) {
                backgrounds.add(sprite);
            },
            rect(x, y, w, h, fill) {
                if (x === 418 && fill === Config.GAUGE_ON) bars.push([x, y]);
            }
        }, game);
        assert.equal(labels.at(-1), "HULL");
        assert.equal(bars.length, 3);
        assert.ok(bars.every(([x]) => x === bars[0][0]));
        assert.ok(bars[0][1] > bars[1][1] && bars[1][1] > bars[2][1]);
    }
    assert.equal(backgrounds.size, Config.SHIP_COLORS.length);
});

test("fallback skips hidden disks and includes visible edges", () => {
    const game = setup();
    // At depth 200 the projection has unit scale and radius 20.
    const visible = (x,y) => game.isVisible(new Asteroid(200, x-230, 160-y, 1));
    assert.equal(visible(50, 42), false);
    assert.equal(visible(420, 42), false);
    assert.equal(visible(30, 250), false);
    assert.equal(visible(434, 240), false);
    assert.equal(visible(230, 160), true);
    assert.equal(visible(60, 250), true);
    assert.equal(visible(86, 62), true);
    assert.equal(visible(75, 220), true);
    assert.equal(visible(83, 220), true);
});

test("a visible off-center rock hits even across a long frame", () => {
    const game = setup();
    game.asteroids = [new Asteroid(50, 36, 0, 3)];
    game.update(0.1);
    assert.equal(game.health, 0);
    assert.equal(game.asteroids.length, 0);
    assert.equal(game.impacts.length, 1);
});

test("only exposed solid pixels of the selected asteroid tile cause an impact", () => {
    const cockpit = { width: 460, data: new Uint8Array(460 * 320 * 4).fill(255) };
    const rocks = { width: 320, data: new Uint8Array(320 * 192 * 4) };
    const visibilityMasks = new VisibilityMasks(cockpit, rocks);
    // At depth 30 this rock is centered offscreen at (470,160).
    // Tile (1,1), local pixel (8,32) projects onto (370,160).
    rocks.data[4 * (96 * 320 + 72) + 3] = 255;
    for (const exposed of [false, true]) {
        const game = setup();
        game.renderer = { visibilityMasks };
        cockpit.data[4 * (160 * 460 + 370) + 3] = exposed ? 0 : 255;
        cockpit.data[4 * (160 * 460 + 400) + 3] = 0;
        game.asteroids = [Object.assign(new Asteroid(31, 36, 0, 2), { texture: 2 })];
        game.update(0.01);
        assert.equal(game.health, exposed ? 1 : 3);
        assert.equal(game.impacts.length, exposed ? 1 : 0);
    }
});

test("Sirius is the brightest star and Orion's belt is intact", () => {
    const { stars } = setup();
    const brightest = stars[stars.length - 1];
    assert.equal(brightest.tile, 4);
    assert.ok(Math.abs(Math.asin(brightest.z) * 180 / Math.PI + 16.7161) < 0.001);
    for (const [ra, dec] of [[85.19, -1.94], [84.05, -1.20], [83.00, -0.30]]) {
        assert.ok(stars.some(s =>
            Math.abs(Config.SKY_RA_DEGREES - Math.atan2(s.y, s.x) * 180 / Math.PI - ra) < 0.02 &&
            Math.abs(Math.asin(s.z) * 180 / Math.PI - dec) < 0.02));
    }
});

test("stars stay on a unit sphere, follow steering and reset with the ship", () => {
    const game = setup();
    const original = game.stars.map(star => ({ ...star }));
    const counts = Config.STAR_WEIGHTS.map(() => 0);
    for (const { x, y, z, tile } of original) {
        assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-12);
        counts[tile]++;
    }
    assert.ok(counts.every(n => n > 0));
    assert.ok(counts[0] + counts[1] > counts[2] + counts[3] && counts[3] > counts[4]);
    game.update(0.1);
    assert.deepEqual(game.stars, original);
    const rock = new Asteroid(1, 0, 0, 1);
    game.asteroids = [rock];
    game.stars = [{ x: 1, y: 0, z: 0, tile: 2 }];
    game.input.isKeyDown = key => key === "KeyD" || key === "KeyW";
    game.handleMovement(0.1);
    const { x, y, z } = rock;
    assert.deepEqual(game.stars[0], { x, y, z, tile: 2 });
    assert.ok(y < 0 && z < 0);
    game.restart();
    assert.deepEqual(game.stars, original);
});

test("all five star footprints stay within half a pixel of their projected centers", () => {
    for (const [tile, center] of [1.5, 1.5, 2, 2, 1.5].entries()) {
        for (const offset of [-0.8, -0.3, 0, 0.3, 0.8]) {
            const calls = [];
            Renderer.prototype.starfield.call({
                ctx: { drawImage: (...args) => calls.push(args) }
            }, [{ x: Config.FOCAL_LENGTH, y: offset, z: offset, tile }]);
            const [, , , , , x, y] = calls[0];
            assert.ok(Math.abs(x + center - (Config.WIDTH / 2 + offset)) <= 0.5);
            assert.ok(Math.abs(y + center - (Config.HEIGHT / 2 - offset)) <= 0.5);
        }
    }
});

test("star projection selects native tiles and culls behind-camera and offscreen stars", () => {
    const atlas = readFileSync(new URL("../assets/sprites/star_atlas.png", import.meta.url));
    assert.equal(atlas.readUInt32BE(16), 15);
    assert.equal(atlas.readUInt32BE(20), 3);
    const calls = [];
    Renderer.prototype.starfield.call({
        starAtlas: atlas, ctx: { drawImage: (...args) => calls.push(args) }
    }, [{ x: 1, y: 0, z: 0, tile: 4 }, { x: -1, y: 0, z: 0 }, { x: 0.1, y: 1, z: 0 }]);
    assert.deepEqual(calls, [[atlas, 12, 0, 3, 3, 229, 159, 3, 3]]);
});

test("a collision-plane disk hidden by the left panel does no damage", () => {
    const game = setup();
    game.asteroids = [new Asteroid(31, -49, -20, 3)];
    game.update(0.01);
    assert.equal(game.health, 3);
    assert.equal(game.impacts.length, 0);
});

import { Renderer, VisibilityMasks } from "../js/renderer.js";
import { readFileSync } from "node:fs";

test("atlas has five columns and three rows of 64px tiles", () => {
    const png = readFileSync(new URL("../assets/sprites/asteroids_atlas.png", import.meta.url));
    assert.equal(png.readUInt32BE(16), 320);
    assert.equal(png.readUInt32BE(20), 192);
});

test("damage changes the atlas row, keeps the column and ends with an explosion", () => {
    const game = setup({ ammo: Infinity });
    const atlas = { complete: true, naturalWidth: 320 };
    const calls = [];
    game.renderer = Object.assign(Object.create(Renderer.prototype), {
        asteroidAtlas: atlas,
        ctx: { drawImage: (...args) => calls.push(args) }
    });
    let explosions = 0;
    game.drawExplosion = () => explosions++;
    for (let texture = 1; texture <= 5; texture++) {
        const rock = new Asteroid(200, 0, 0, 3);
        assert.ok(Number.isInteger(rock.texture) && rock.texture >= 1 && rock.texture <= 5);
        rock.texture = texture;
        game.asteroids = [rock];
        for (const row of [128, 64, 0]) {
            game.drawAsteroid(rock);
            assert.deepEqual(calls.shift(), [atlas, (texture-1)*64, row, 64, 64, 210, 140, 40, 40]);
            game.shoot();
        }
        game.drawAsteroid(rock);
        assert.equal(calls.length, 0);
        assert.equal(explosions, texture);
    }
});

test("all three explosion types play five frames left to right on kills and impacts", () => {
    const png = readFileSync(new URL("../assets/sprites/explosions_atlas.png", import.meta.url));
    assert.equal(png.readUInt32BE(16), 320);
    assert.equal(png.readUInt32BE(20), 192);
    for (const hit of [false, true]) {
        for (let row = 0; row < 3; row++) {
            const game = setup();
            const atlas = { complete: true, naturalWidth: 320 };
            const calls = [];
            const renderer = Object.assign(Object.create(Renderer.prototype), {
                text() {}, number() {},
                explosionAtlas: atlas,
                canvas: { width: Config.WIDTH, height: Config.HEIGHT },
                ctx: new Proxy({ drawImage: (...args) => { if (args[0] === atlas) calls.push(args); } },
                    { get: (target, key) => target[key] ?? (() => {}) })
            });
            game.renderer = renderer;
            const rock = new Asteroid(hit ? 31 : 600, 0, 0, 1);
            rock.explosionRow = row;
            game.asteroids = [rock];
            if (hit) game.update(0.01);
            else game.shoot();
            for (let frame = 0; frame < 5; frame++) {
                game.draw();
                assert.equal(calls.length, 1);
                assert.deepEqual(calls.shift().slice(0,5), [atlas, frame*64, row*64, 64, 64]);
                game.update(0.08);
            }
            game.draw();
            assert.equal(calls.length, 0);
        }
    }
});

test("menu defaults and typed settings come from config", () => {
    assert.deepEqual(menuSettings(), {
        difficulty: "Normal", ammo: 10, health: 3, color: "#FF5555"
    });
    assert.deepEqual(menuSettings({ difficulty: "Hard", ammo: "None", health: "Unlimited", color: "Grey" }), {
        difficulty: "Hard", ammo: 0, health: Infinity, color: "#AAAAAA"
    });
});

test("death stop duration clips travel and leaves restart independent", () => {
    const original = Config.DEATH_STOP_SECONDS;
    try {
        for (const seconds of [0, .25, 1, 4]) {
            Config.DEATH_STOP_SECONDS = seconds;
            const game = setup({ health: 1 });
            impact(game);
            game.speed = 300;
            const rock = new Asteroid(900, 0, 0, 1);
            game.asteroids = [rock];
            game.input.wasPressed = key => key === "KeyR";
            game.update(.5);
            assert.equal(game.alive, false);
            const moving = Math.min(.5, seconds);
            const speed = seconds ? 300 * (1 - moving / seconds) : 0;
            assert.equal(game.speed, speed);
            assert.equal(rock.x, 900 - moving * (300 + speed) / 2);
            game.update(.5);
            assert.ok(game.alive);
        }
    } finally {
        Config.DEATH_STOP_SECONDS = original;
    }
});

test("menu labels are compact and diagonal corners are outside the buttons", () => {
    const menu = new Menu(new Set());
    const words = [];
    menu.draw({ clear(){}, starfield(){}, rect(){}, text(value){ words.push(value); } }, 0);
    assert.ok(words.join("").includes("COLOR:REDDIFF:NORMALHP:3AMMO:10START"));
    assert.ok(words.includes("START"));
    assert.equal(menu.hit(38,111), undefined);
    assert.equal(menu.hit(213,134), undefined);
    assert.equal(menu.hit(38,134), "color");
    assert.equal(menu.hit(213,111), "color");
});

test("ammo gauge and both recharge strips follow the selected capacity", () => {
    for (const ammo of Object.values(Config.MENU.ammo)) {
        const game = setup({ ammo });
        const rects = [];
        const renderer = { image() {}, text() {}, number() {}, rect: (...args) => rects.push(args) };
        game.shoot();
        game.ammoTimer = Config.AMMO_REGEN_INTERVAL / 2;
        drawCockpit(renderer, game);
        const gauge = rects.filter(([, y]) => y === 301);
        const count = ammo === 0 || ammo === Infinity ? 10 : ammo;
        assert.equal(gauge.length, count);
        assert.equal(gauge.filter(r => r[4] === Config.GAUGE_ON).length,
            ammo === Infinity ? 10 : Math.max(0, ammo - 1));
        const lights = rects.filter(r => r[2] === 7 && r[3] === 1);
        assert.equal(lights.length, 6 * (ammo === 0 ? 0 : ammo === Infinity ? 5 : 2));
        for (const [x,y] of lights) {
            assert.ok(lights.some(([a,b]) => a === 460 - x - 7 && y === b));
        }
    }
});

test("each menu color has a native-size cockpit PNG", () => {
    for (const name of Object.keys(Config.MENU.color)) {
        const png = readFileSync(new URL(`../assets/sprites/cockpit_${name.toLowerCase()}.png`, import.meta.url));
        assert.equal(png.readUInt32BE(16), Config.WIDTH);
        assert.equal(png.readUInt32BE(20), Config.HEIGHT);
    }
});

test("DOS atlas uses the original 16 by 16 layout and integer scaling", () => {
    const png = readFileSync(new URL("../assets/fonts/ascii_dos.png", import.meta.url));
    assert.equal(png.readUInt32BE(16), 128);
    assert.equal(png.readUInt32BE(20), 224);
    const calls = [];
    const renderer = Object.assign(Object.create(Renderer.prototype), {
        font: {}, ctx: { drawImage: (...args) => calls.push(args) }
    });
    renderer.text("A", 100, 50, "#FFFFFF", 2);
    assert.deepEqual(calls[0], [renderer.font, 8, 56, 8, 14, 92, 36, 16, 28]);
});

test("seven-segment clock colon and long scores stay within the instrument", () => {
    const png = readFileSync(new URL("../assets/fonts/digits_atlas.png", import.meta.url));
    assert.equal(png.readUInt32BE(16), 110);
    assert.equal(png.readUInt32BE(20), 15);
    const calls = [];
    const renderer = Object.assign(Object.create(Renderer.prototype), {
        digits: {}, ctx: { drawImage: (...args) => calls.push(args) }
    });
    renderer.number("07:24", 53, 49, "#FFFFFF", 62);
    assert.deepEqual(calls.map(call => call[1]), [0,70,100,20,40]);
    calls.length = 0;
    renderer.number("20475189", 418, 68, "#FFFFFF", 60);
    assert.ok(calls.every(([, , , , , x, , width]) => x >= 388 && x + width <= 448));
});

test("both laser beams use the selected color and a white core", () => {
    for (const color of Config.SHIP_COLORS) {
        const game = setup({ color });
        const colors = [];
        game.renderer = { polygon: (_, ink) => colors.push(ink) };
        game.shoot();
        game.drawLasers();
        assert.deepEqual(colors, [color, "#FFFFFF", color, "#FFFFFF"]);
    }
});

test("only a depleted finite magazine heats the muzzle until refill", () => {
    const game = setup({ ammo: 3 });
    function overlay(game) {
        let image;
        drawCockpit({ cockpit: "cold", hotCockpit: "hot", image: sprite => image = sprite,
            rect() {}, text() {}, number() {} }, game);
        return image;
    }
    game.shoot();
    game.shoot();
    assert.equal(overlay(game), "cold");
    game.shoot();
    assert.equal(overlay(game), "hot");
    game.handleAmmo(Config.AMMO_REGEN_INTERVAL);
    assert.equal(overlay(game), "cold");
    for (const ammo of [0, Infinity]) {
        const special = setup({ ammo });
        special.shoot();
        assert.equal(overlay(special), "cold");
    }
});

test("score windows keep six full-size digits and scale longer values", () => {
    for (const length of [6, 7, 8, 9]) {
        const calls = [];
        const renderer = Object.assign(Object.create(Renderer.prototype), {
            digits: {}, ctx: { drawImage: (...args) => calls.push(args) }
        });
        renderer.number("9".repeat(length), 418, 43, "#FFFFFF", 60);
        assert.equal(calls.length, length);
        for (const [, , , , , x, , w, h] of calls) {
            assert.ok(x >= 388 && x + w <= 448);
            assert.ok(length === 6 ? h === 15 : h < 15);
        }
    }
});

import { lights, updateInstruments, drawDiodes, configChanged } from "../js/diodes.js";
import { webcrypto } from "node:crypto";

test("2-6 checks file bytes independently of menu settings and survives restart", async () => {
    const g = setup({ difficulty: "Hard", ammo: Infinity, health: 10, color: "#5555FF" });
    const bytes = readFileSync(new URL("../js/config.js", import.meta.url));
    g.configChanged = await configChanged(bytes, webcrypto.subtle);
    assert.equal(lights(g)[1][5], false);
    g.configChanged = await configChanged(Buffer.concat([bytes, Buffer.from(" ")]), webcrypto.subtle);
    g.restart();
    assert.equal(lights(g)[1][5], true);
});

test("achievement LEDs distinguish locked, saved and current across restarts", () => {
    const g = setup();
    function top() {
        const colors = [];
        drawDiodes({ rect(x,y,w,h,color) { if (y === 6) colors.push(color); } }, g);
        return colors;
    }
    assert.deepEqual(top(), []);
    g.achievements.add(0);
    assert.deepEqual(top(), ["#FF5555"]);
    g.score = 5000;
    updateInstruments(g);
    assert.deepEqual(top(), ["#FFFF55"]);
    g.restart();
    assert.deepEqual(top(), ["#FF5555"]);
});

test("weapon lamps follow the nearest target, overheat, kill and recharge", () => {
    const g = setup({ ammo: 1 });
    g.asteroids = [new Asteroid(500, 0, 0, 3), new Asteroid(300, 0, 0, 1)];
    assert.equal(lights(g)[0][7], true);
    assert.equal(lights(g)[0][8], false);
    g.shoot();
    const [left, right] = lights(g);
    assert.deepEqual(left, [true,false,true,true,true,false,false,true,true,false,true,true]);
    assert.equal(right[5], false);
    g.elapsedTime = .6;
    assert.equal(lights(g)[0][4], false);
    g.handleAmmo(5);
    assert.equal(lights(g)[0][3], false);
    assert.equal(lights(g)[0][9], false);
    g.restart();
    assert.equal(lights(g)[1][11], true);
    assert.equal(lights(g)[0][9], true);
});

test("impact and hull lamps prioritize death and last HP", () => {
    const g = setup({ health: 10 });
    g.health = 1;
    g.elapsedTime = .08;
    g.asteroids = [new Asteroid(120, 0, 0, 1)];
    assert.equal(lights(g)[0][11], false);
    assert.equal(lights(g)[1][9], false);
    g.asteroids = [];
    assert.equal(lights(g)[0][11], true);
    impact(g);
    assert.equal(lights(g)[0][11], false);
    assert.equal(lights(g)[1][9], true);
});

import { landmarks, landmarkByStar } from "../js/landmarks.js";

test("sky search counts constellations once and distinguishes repeat sightings", () => {
    const g = setup();
    const background = g.stars.find(s => !landmarkByStar.has(s.id));
    const catalogIds = new Set(g.stars.map(s => s.id));
    const aim = (id, seconds) => {
        g.stars = [{ id, x: 1, y: .01, z: 0 }, { id: background.id, x: 1, y: 0, z: 0 }];
        g.elapsedTime = seconds;
        updateInstruments(g);
        let color;
        drawDiodes({ rect(x,y,w,h,c) { if (x === 268 && y === 6) color = c; } }, g);
        return color;
    };
    assert.equal(landmarks.length, 17);
    landmarks.forEach((group, i) => {
        assert.ok(group.stars.includes(group.id));
        for (const id of group.stars) {
            assert.ok(catalogIds.has(id));
            assert.equal(landmarkByStar.get(id), group);
        }
        const other = group.stars.find(id => id !== group.id);
        aim(other, i*6);
        assert.equal(aim(other, i*6+2), "#FFFF55");
        assert.equal(g.achievements.has(11), i >= 9);
        aim(group.id, i*6+3);
        assert.equal(aim(group.id, i*6+5), "#FF5555");
        assert.equal(g.panel.found.size, i+1);
    });
});

test("landmarks require continuous aim and cannot be counted twice", () => {
    const g = setup();
    g.stars = [{ x: 1, y: 0, z: 0, id: Config.SKY_TARGETS[0] }];
    for (const [time, y] of [[0,0],[1,.1],[2,0],[3,0],[4,0],[7,0]]) {
        g.elapsedTime = time;
        g.stars[0].y = y;
        updateInstruments(g);
        assert.equal(g.panel.found.size, time < 4 ? 0 : 1);
        assert.equal(lights(g)[2][11], time === 4);
    }
});

test("only destroying the specific imminent threat earns B, even between flashes", () => {
    const g = setup({ ammo: Infinity });
    g.elapsedTime = 301.08;
    g.health = 1;
    const edge = Config.COLISION_DEPTH + g.speed * Config.IMPACT_WARNING;
    g.asteroids = [new Asteroid(edge+1,0,0,1),new Asteroid(100,25,0,1)];
    assert.ok(g.impactImminent(g.asteroids[1]));
    g.shoot();
    updateInstruments(g);
    assert.ok(!g.panel.run.has(10));
    g.asteroids = [new Asteroid(edge,0,0,2)];
    g.shoot();
    updateInstruments(g);
    assert.ok(!g.panel.run.has(10));
    g.elapsedTime = .08;
    assert.equal(lights(g)[0][11],false);
    g.shoot();
    updateInstruments(g);
    assert.ok(g.panel.run.has(10));
    g.restart();
    assert.equal(g.panel.intercepted,false);
});

test("legacy one-hull saves do not unlock the interception achievement", () => {
    const map = new Map([["asteroidShooter.player.v1.Ace", '{"awards":[0,10,11]}']]);
    const storage = { getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v) };
    const profiles = new Profiles(storage);
    profiles.select("Ace");
    assert.deepEqual([...profiles.current.awards],[0,11]);
    profiles.current.awards.add(10);
    profiles.save();
    assert.ok(new Profiles(storage).current.awards.has(10));
});

test("all twelve must be earned together even with previously saved awards", () => {
    const g = setup({ difficulty: "Hard", health: 1 });
    g.panel.intercepted = true;
    g.score = 100000;
    g.asteroidsDestoryed = 50;
    g.elapsedTime = 421;
    updateInstruments(g);
    assert.equal(g.achievements.size, 11);
    assert.ok(lights(g)[1][0]);
    g.restart();
    g.panel.found = new Set(Config.SKY_TARGETS.slice(0,10));
    updateInstruments(g);
    assert.equal(g.achievements.size, 12);
    assert.equal(g.panel.run.size, 1);
    g.panel.intercepted = true;
    g.score = 100000;
    g.asteroidsDestoryed = 50;
    g.elapsedTime = 421;
    updateInstruments(g);
    assert.equal(g.achievements.size, 13);
    assert.ok(lights(g)[2].every(Boolean));
});

test("shots and impacts reset streaks including unlimited hull hits", () => {
    const g = setup({ health: Infinity });
    g.elapsedTime = 59;
    g.shoot();
    g.elapsedTime = 299;
    impact(g);
    g.elapsedTime = 301;
    updateInstruments(g);
    assert.ok(g.panel.run.has(8));
    assert.ok(!g.panel.run.has(9));
    assert.ok(!g.panel.run.has(10));
});

import { Menu } from "../js/menu.js";

test("canvas settings wrap, hit boxes match and launch uses typed values", () => {
    const menu = new Menu(new Set());
    assert.deepEqual(menu.settings, menuSettings());
    for (const [field, values] of Object.entries(Config.MENU)) {
        const [,x,y] = menu.controls().find(([id]) => id === field);
        for (const value of Object.values(values)) {
            assert.equal(menu.settings[field], value);
            menu.activate(menu.hit(x+5,y+5));
        }
    }
    assert.deepEqual(menu.settings, menuSettings());
    menu.seen = true;
    assert.equal(menu.activate(menu.hit(230,260)), "start");
    assert.equal(menu.hit(0,0), undefined);
});

test("menu skips reserved colors and clients cannot change shared rules", () => {
    const menu = new Menu(new Set(), {host:false,taken:new Set(["#FF5555","#55FF55"])});
    assert.equal(menu.settings.color, "#5555FF");
    menu.activate("color");
    assert.equal(menu.settings.color, "#FFFF55");
    menu.activate("difficulty");
    assert.equal(menu.settings.difficulty, "Normal");
    assert.equal(menu.activate("start"), undefined);
});

test("achievement list and reset are distinct and reset defaults to cancel", () => {
    const menu = new Menu(new Set([0]));
    menu.activate(menu.hit(74,16));
    assert.equal(menu.page, "awards");
    menu.activate("back");
    menu.activate(menu.hit(396,16));
    assert.equal(menu.page, "reset");
    assert.equal(menu.activate(menu.focus), undefined);
    assert.equal(menu.page, "main");
    menu.activate("reset");
    assert.equal(menu.activate(menu.hit(280,180)), "clear");
});

import { Profiles } from "../js/profiles.js";
import { Tutorial } from "../js/tutorial.js";

test("guest profiles ignore legacy awards and never persist new ones", () => {
    const data = new Map([["asteroidShooter.achievements.v1","[2]"]]);
    const storage = { getItem:k => data.get(k) ?? null, setItem:(k,v) => data.set(k,v) };
    const profiles = new Profiles(storage);
    assert.equal(profiles.current.awards.size,0);
    data.set("asteroidShooter.player.v1.?ANONYM?", JSON.stringify({awards:[1,3]}));
    profiles.select("abcdefghijklmnop");
    assert.equal(profiles.name,"abcdefghijkl");
    assert.equal(profiles.current.awards.size,0);
    profiles.current.awards.add(4);
    profiles.current.seen = true;
    profiles.save();
    const restored = new Profiles(storage);
    assert.ok(restored.current.seen);
    assert.deepEqual([...restored.current.awards],[4]);
    restored.select("  ");
    assert.equal(restored.name,"?ANONYM?");
    assert.equal(restored.current.seen,false);
    assert.equal(restored.current.awards.size,0);
    restored.current.awards.add(5);
    restored.save();
    assert.deepEqual(JSON.parse(data.get(restored.key)).awards,[]);
    assert.equal(new Profiles(storage).current.awards.size,0);
});

test("BEST persists per pilot across reloads, lower scores and award resets", () => {
    const data = new Map();
    const storage = { getItem:k => data.get(k) ?? null, setItem:(k,v) => data.set(k,v) };
    const profiles = new Profiles(storage);
    profiles.select("Ace");
    profiles.recordBest(51000.75);
    profiles.recordBest(20);
    profiles.select("Nova");
    assert.equal(profiles.current.best,0);
    profiles.recordBest(900);
    const restored = new Profiles(storage);
    assert.equal(restored.current.best,900);
    restored.select("Ace");
    assert.equal(restored.current.best,51000);
    restored.current.awards.clear();
    restored.save();
    assert.equal(new Profiles(storage).current.best,51000);
});

test("first launch offers practice or skip and remembers a returning pilot", () => {
    const m = new Menu(new Set());
    assert.equal(m.activate("start"), undefined);
    assert.equal(m.page,"warning");
    assert.equal(m.activate("skip"), "start");
    m.activate("start");
    assert.equal(m.activate(m.focus),"tutorial");
    m.seen = true;
    assert.equal(m.activate("start"),"start");
    assert.equal(m.activate(m.hit(230,300)),"tutorial");
});

for (const grayFirst of [true,false]) {
    test("interactive training from steering to death, gray first = " + grayFirst, () => {
        let key = "";
        const g = new Tutorial(null, {}, { isKeyDown:k=>k===key, wasPressed:k=>k===key });
        const tick = (k="",dt=.1) => { key = k; return g.update(dt); };
        const wait = n => { for(let i=0;i<n;i++) tick(); };
        assert.deepEqual(g.asteroids.map(a=>a.health),[1,1,3]);
        tick("Space");
        assert.equal(g.panel.lastShot,-Infinity);
        if (grayFirst) for (let i=0;i<5;i++) tick("ArrowUp");
        else for (const k of ["KeyA","KeyD","KeyW","KeyS"]) tick(k);
        assert.equal(g.stage,"aim");
        tick("Space");
        assert.equal(g.panel.lastShot,-Infinity);
        const [a,b,c] = g.asteroids;
        for (const rock of grayFirst ? [c,a,b] : [a,b,c]) {
            if (g.stage === "shot" || g.stage === "limited") wait(30);
            Object.assign(rock, {x:250,y:0,z:0});
            tick();
            const health = rock.health;
            if (health === 3) {
                assert.equal(g.instructions()[0],"GRAY ROCKS CAN TAKE 3 HITS");
                assert.match(g.instructions()[1],/3 HP LEFT/);
            }
            for (let i=0;i<health;i++) tick("Space");
            assert.ok(rock.health <= 0);
            if (g.asteroidsDestoryed === 1) {
                assert.equal(g.stage,"shot");
                assert.equal(g.ammo,Infinity);
            }
            if (g.asteroidsDestoryed === 2) {
                assert.equal(g.stage,"limited");
                assert.equal(g.ammo,3);
            }
        }
        assert.equal(g.stage,"hot");
        assert.equal(g.ammo,0);
        wait(30);
        assert.equal(g.stage,"reload");
        wait(30);
        assert.equal(g.ammo,2);
        assert.equal(g.stage,"drop");
        assert.equal(g.speed,0);
        wait(30);
        assert.equal(g.stage,"speedup");
        assert.deepEqual(g.instructions(),["SPEEDUP"]);
        assert.ok(g.asteroids.length);
        wait(5);
        assert.deepEqual(g.instructions(),[]);
        wait(11);
        assert.ok(g.speed > 60 && g.speed < 100);
        assert.ok(g.asteroids.every(a=>a.health===1));
        wait(16);
        assert.equal(g.speed,150);
        for (const [hp,left] of [[1,4],[2,2],[3,0]]) {
            if (hp > 1) {
                const hull = g.health;
                g.asteroids = [new Asteroid(31,0,0,1)];
                tick();
                assert.equal(g.health,hull);
                assert.match(g.instructions()[1],/IGNORED/);
            }
            g.asteroids = [new Asteroid(31,0,0,hp)];
            tick();
            assert.equal(g.health,left);
            if (left) wait(52);
        }
        assert.equal(g.alive,false);
        assert.equal(tick("Space"),undefined);
        wait(11);
        tick("KeyR");
        assert.equal(g.alive,false);
        assert.equal(tick("Space"),"menu");
    });
}

test("practice cannot unlock achievements or light achievement LEDs", () => {
    const g = new Tutorial(null, {}, { isKeyDown:()=>false, wasPressed:()=>false });
    g.elapsedTime = 500;
    g.score = 100000;
    g.onUnlock = () => assert.fail("practice must not save");
    g.update(.1);
    assert.equal(g.achievements.size,0);
    assert.equal(g.panel.run.size,0);
    assert.ok(!lights(g)[2].some(Boolean));
    assert.equal(lights(g)[1][0],false);
});

test("the second target is elevated and the third enters from the upper right", () => {
    let key = "";
    const g = new Tutorial(null, {}, { isKeyDown:k=>k===key, wasPressed:()=>false });
    const [a,b,c] = g.asteroids;
    const visible = () => g.asteroids.filter(rock => g.isVisible(rock));
    assert.deepEqual(visible(),[a]);
    for (const [rock,next] of [[a,b],[b,c],[c,null]]) {
        for (let i=0; i<65 && g.target() !== rock; i++) {
            key = Math.abs(rock.y) > Math.abs(rock.z)
                ? (rock.y < 0 ? "ArrowLeft" : "ArrowRight") : "ArrowUp";
            g.update(.1);
        }
        assert.equal(g.target(),rock);
        if (next) {
            assert.ok(visible().includes(next));
            assert.ok(next === b ? next.y < 0 : next.y > 0);
            const screenY = Config.HEIGHT/2 - Config.FOCAL_LENGTH * next.z / next.x;
            assert.ok(screenY < (next === b ? 125 : 90));
        }
        if (rock === a) assert.ok(!visible().includes(c));
    }
    key = "ArrowRight";
    for (let i=0;i<60;i++) g.update(.1);
    assert.equal(g.asteroids.length,3);
    assert.equal(g.health,5);
});

test("tutorial collision hints stay short and both death lines have black backing", () => {
    const g = new Tutorial(null,{}, {});
    g.phase("brown");
    assert.deepEqual(g.instructions(),["FLY INTO A BROWN ROCK"]);
    g.hits = 1;
    g.phase("gray");
    assert.deepEqual(g.instructions(),["FLY INTO A GRAY ROCK"]);
    const calls = [];
    g.drawDeathMessage({rect:(...args)=>calls.push(args.at(-1)),text:s=>calls.push(s)});
    assert.deepEqual(calls,["#000000","AT 0 HP, THE GAME IS OVER","#000000","Press SPACE to go to menu"]);
});

test("each laser fires once and rock damage never overlaps the kill cue", () => {
    const game = setup({ ammo: 3 });
    const played = [];
    game.sounds = { play: name => played.push(name) };
    game.asteroids = [new Asteroid(400,0,0,2)];
    game.shoot();
    game.shoot();
    game.shoot();
    assert.deepEqual(played, ["laser_shoot","asteroid_hit","laser_shoot","asteroid_kill","laser_shoot"]);
    game.input.isKeyDown = key => key === "Space";
    game.input.wasPressed = key => key === "Space";
    game.handleShooting(.1);
    game.input.wasPressed = () => false;
    game.handleShooting(.3);
    assert.deepEqual(played.slice(5), ["no_ammo"]);
});

test("only collisions accepted by the game play player_hit", () => {
    const game = setup();
    const played = [];
    game.sounds = { play: name => played.push(name) };
    game.asteroids = [new Asteroid(31,500,0,1)];
    game.update(.01);
    assert.deepEqual(played, []);
    impact(game);
    assert.deepEqual(played, ["player_hit"]);
});

import { Sounds } from "../js/sounds.js";

test("fatal collisions replace the hull cue with a single death sound", () => {
    const g = setup({ health: 2 });
    const played = [];
    g.sounds = { play: name => played.push(name) };
    g.asteroids = [new Asteroid(31,0,0,1), new Asteroid(31,0,0,1)];
    g.update(.01);
    g.update(.1);
    assert.deepEqual(played, ["player_death"]);
});

test("diodes stay silent throughout play and death", () => {
    const g = setup();
    const played = [];
    g.sounds = { play: name => played.push(name) };
    const draw = () => drawDiodes({rect(){}},g);
    draw();
    g.panel.best = true;
    draw();
    draw();
    g.panel.best = false;
    draw();
    assert.deepEqual(played, []);
    g.alive = false;
    g.panel.best = true;
    draw();
    assert.deepEqual(played, []);
});

test("effects use independent live volume", () => {
    const s = new Sounds();
    s.context = { state:"running",
        createGain: () => ({ connect(){}, gain:{ setTargetAtTime(v){this.value=v;} } }),
        createBufferSource: () => ({
        playbackRate:{value:1}, connect(){}, start(){}, stop(){this.stopped=true;}
    }) };
    s.buffers.set("player_death",{});
    s.setVolume(.35);
    s.play("player_death");
    assert.equal(s.output.gain.value, .35);
    s.setVolume(0);
    assert.equal(s.output.gain.value, 0);
    assert.equal(s.active.size,1);
    assert.equal([...s.active.keys()][0].playbackRate.value,1);
    s.stop();
    assert.equal(s.active.size,0);
});

import { Preferences, keyName } from "../js/preferences.js";
import { Input } from "../js/input.js";

test("paused exit defaults to cancel and requires explicit confirmation", () => {
    const menu = new Menu(new Set([3]));
    menu.activate("quit");
    const labels = [];
    menu.drawQuit({rect(){},text:value=>labels.push(value)});
    assert.deepEqual(labels,["Do you want to return to the menu?","CANCEL","CONFIRM"]);
    assert.equal(menu.focus,"cancel");
    assert.equal(menu.activate(undefined),undefined);
    assert.equal(menu.activate("start"),undefined);
    assert.equal(menu.page,"quit");
    assert.equal(menu.activate(menu.focus),"stayPaused");
    menu.activate("quit");
    menu.move(1);
    assert.equal(menu.activate("cancel"),"stayPaused");
    menu.activate("quit");
    menu.move(1);
    assert.equal(menu.activate(menu.focus),"leaveGame");
    assert.equal(menu.page,"main");
    assert.equal(menu.focus,"start");
    menu.activate("quit");
    assert.equal(menu.activate(menu.hit(292,184)),"leaveGame");
    assert.ok(menu.saved.has(3));
});

test("P starts a flight and pause freezes gameplay, tutorial and audio until resumed", () => {
    const menu = new Menu(new Set());
    const play = menu.shortcut({code:"KeyP"});
    menu.activate(play);
    assert.equal(menu.page,"warning");
    menu.page = "main";
    menu.seen = true;
    assert.equal(menu.activate(play),"start");
    const calls = [];
    const g = setup();
    g.sounds = {context:{
        async suspend(){ calls.push("pause"); },
        async resume(){ calls.push("resume"); }
    }};
    g.togglePause();
    g.update(3);
    assert.equal(g.elapsedTime,0);
    g.togglePause();
    g.sounds = null;
    g.update(.1);
    assert.equal(g.elapsedTime,.1);
    assert.deepEqual(calls,["pause","resume"]);
    g.alive = false;
    g.togglePause();
    assert.equal(g.paused,false);
    const t = new Tutorial(null,{},g.input);
    t.togglePause();
    t.update(3);
    assert.equal(t.age,0);
});

test("older layouts using P keep their action and get a free pause key", () => {
    const keys = {KeyW:"KeyW",KeyA:"KeyA",KeyS:"KeyS",KeyD:"KeyD",Space:"KeyP",KeyR:"KeyR"};
    const prefs = new Preferences({getItem:()=>JSON.stringify({bindings:keys})});
    assert.equal(prefs.bindings.Space,"KeyP");
    assert.equal(prefs.bindings.KeyP,"Space");
});

test("menu shortcuts respect text input, capture, modifiers and repeats", () => {
    const m = new Menu(new Set());
    const command = (key, extra) => m.shortcut({code:"Key"+key,...extra});
    assert.deepEqual([..."CDHALNSKMFT"].map(key=>command(key)), [
        "color","difficulty","health","ammo","board","name","stats","settings","mute","fullscreen","tutorial"
    ]);
    assert.equal(command("T",{repeat:true}),undefined);
    assert.equal(command("L",{ctrlKey:true}),undefined);
    m.activate(command("M"));
    assert.equal(m.prefs.muted,true);
    assert.equal(m.focus,"start");
    assert.equal(m.activate(command("F")),"fullscreen");
    m.activate(command("N"));
    assert.equal(command("M"),undefined);
    m.activate("cancel");
    m.activate(command("K"));
    assert.equal(command("M"),"mute");
    m.activate("keyboard");
    m.activate("KeyW");
    assert.equal(command("F"),undefined);
});

test("pilot keyboard layouts survive switching and reload without changing the legacy layout", () => {
    const data = new Map();
    const storage = { getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v) };
    const old = new Preferences(storage);
    old.capture = "Space";
    old.bind("KeyP");
    const prefs = new Preferences(storage,"Pilot");
    const bindings = prefs.bindings;
    assert.equal(bindings.Space,"KeyP");
    prefs.capture = "Space";
    prefs.bind("KeyM");
    prefs.selectPlayer("?ANONYM?");
    assert.equal(bindings.Space,"KeyP");
    prefs.resetKeys();
    prefs.selectPlayer("Pilot");
    assert.equal(bindings.Space,"KeyM");
    assert.equal(new Preferences(storage,"Pilot").bindings.Space,"KeyM");
    assert.equal(new Preferences(storage,"?ANONYM?").bindings.Space,"Space");
    assert.equal(new Preferences(storage,"Other").bindings.Space,"KeyP");
});

test("in-game music shortcut shares menu mute state and respects custom M controls", () => {
    const data = new Map();
    const storage = { getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v) };
    const menu = new Menu(new Set());
    const prefs = menu.prefs = new Preferences(storage,"Pilot");
    const key = { code:"KeyM" };
    assert.ok(prefs.musicShortcut(key));
    assert.ok(!prefs.musicShortcut({...key,ctrlKey:true}));
    prefs.setVolume("music",45);
    prefs.setVolume("sound",70);
    prefs.toggleMusic();
    assert.ok(new Preferences(storage,"Pilot").muted);
    menu.activate("mute");
    assert.deepEqual([prefs.muted,prefs.music,prefs.sound],[false,45,70]);
    prefs.capture = "Space";
    prefs.bind("KeyM");
    assert.ok(!prefs.musicShortcut(key));
    assert.ok(prefs.musicShortcut({...key,shiftKey:true}));
});

test("settings layout, audio levels, mute and navigation", () => {
    const menu = new Menu(new Set());
    let saved;
    const storage = { getItem: () => saved, setItem: (_, data) => { saved = data; } };
    const prefs = menu.prefs = new Preferences(storage);
    menu.activate(menu.hit(334,165));
    assert.equal(menu.page, "settings");
    assert.equal(menu.activate("fullscreen"), "fullscreen");
    menu.activate("music",-1);
    menu.activate("mute");
    prefs.setVolume("sound", 25);
    const restored = new Preferences(storage);
    assert.deepEqual([restored.music,restored.sound,restored.muted], [95,25,true]);
    menu.activate("mute");
    assert.equal(prefs.music,95);
    for (const page of ["settings","keyboard","main"]) {
        menu.page = page;
        const labels = [];
        menu.draw({ clear(){}, rect(){}, starfield(){}, text(value,x,y,color,size=1) {
            assert.equal(typeof value,"string");
            assert.ok(x >= value.length*4*size && x+value.length*4*size <= 460, value);
            labels.push(value);
        } },0);
        for (const [id,x,y,w,h] of menu.controls()) assert.equal(menu.hit(x+w/2,y+h/2),id);
        assert.ok(labels.includes(page === "keyboard" ? "KEYBOARD CONFIG" : "SETTINGS"));
    }
    menu.activate("settings");
    menu.activate("keyboard");
    menu.activate("cancel");
    assert.equal(menu.page, "settings");
    menu.activate("back");
    assert.equal(menu.page, "main");
});

test("binding changes persist, preserve arrows and update pilot prompts", () => {
    let saved;
    const storage = { getItem: () => saved, setItem: (_, data) => { saved = data; } };
    const prefs = new Preferences(storage);
    prefs.capture = "KeyW";
    prefs.bind("ArrowLeft");
    assert.equal(prefs.bindings.KeyW,"KeyW");
    prefs.bind("KeyD");
    assert.equal(prefs.bindings.KeyD,"KeyW");
    prefs.capture = "Space";
    prefs.bind("KeyF");
    const input = Object.create(Input.prototype);
    input.bindings = new Preferences(storage).bindings;
    input.keys = { ArrowLeft:true, KeyD:true };
    input.pressedKeys = {KeyF:true};
    assert.ok(input.isKeyDown("ArrowLeft"));
    assert.ok(input.isKeyDown("KeyW"));
    assert.ok(input.wasPressed("Space"));
    assert.equal(keyName(input,"Space"),"F");
    const g = setup();
    g.input = input;
    const labels = [];
    g.drawDeathMessage({text: v => labels.push(v)});
    assert.ok(labels.includes("Press F to go to menu"));
    const t = new Tutorial(null,{},input);
    assert.match(t.instructions()[0],/D A S W/);
    prefs.resetKeys();
    assert.equal(new Preferences(storage).bindings.Space,"Space");
});
