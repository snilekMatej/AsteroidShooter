import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Music } from "../js/music.js";
import { inflateSync } from "node:zlib";
import { TransformStream } from "node:stream/web";

// Node 16 has experimental fetch but lacks the browser decompression API.
globalThis.DecompressionStream ??= class {
    constructor(format) {
        assert.equal(format, "deflate");
        const chunks = [];
        return new TransformStream({
            transform(chunk) { chunks.push(chunk); },
            flush(controller) { controller.enqueue(inflateSync(Buffer.concat(chunks))); }
        });
    }
};

test("SN music playback, transitions and death delays", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = async url => new Response(await readFile(url));
    const ctx = {
        state: "running", currentTime: 10,
        createGain() {
            return { gain: { setTargetAtTime(value) { this.value = value; } }, connect() {} };
        },
        createBuffer(channels, frames, rate) {
            const samples = new Float32Array(frames);
            return { duration: frames / rate, getChannelData: () => samples };
        },
        createBufferSource() {
            return { connect() {}, start(time) { this.time = time; }, stop() { this.stopped = true; } };
        }
    };
    try {
        const music = new Music();
        await music.update(ctx, null);
        const [menu] = music.sources;
        assert.equal(menu.loop, true);
        assert.equal(music.output.gain.value, 1);
        music.setVolume(0);
        assert.equal(music.output.gain.value, 0);
        music.setVolume(.6);
        assert.equal(menu.buffer.duration, 96);
        const game = { alive: true, elapsedTime: 600, score: 50000 };
        await music.update(ctx, game);
        assert.ok(menu.stopped);
        const [intro, loop] = music.sources;
        function rms(source) {
            const samples = source.buffer.getChannelData(0);
            return Math.sqrt(samples.reduce((sum, v) => sum + v*v, 0) / samples.length);
        }
        const target = rms(menu) * .6 * .66;
        for (const track of [intro, loop]) {
            const ratio = rms(track) * music.output.gain.value / target;
            assert.ok(Math.abs(20 * Math.log10(ratio)) < 1);
        }
        assert.equal(intro.loop, false);
        assert.equal(loop.loop, true);
        assert.equal(loop.time, intro.time + 32);
        assert.equal(loop.buffer.duration, 32);
        game.alive = false;
        await music.update(ctx, game);
        assert.ok(intro.stopped && loop.stopped);
        const [death] = music.sources;
        assert.equal(death.time, 14);
        assert.equal(music.output.gain.value, 2.4);
        for (const [source, gain] of [[intro, 16.6 * .66], [loop, 16.6 * .66], [death, 4]]) {
            const peak = source.buffer.getChannelData(0).reduce((max, v) => Math.max(max, Math.abs(v)), 0);
            assert.ok(peak * gain <= 1, "Track clips at full music volume");
        }
        assert.equal(death.loop, false);
        await music.update(ctx, game);
        assert.equal(music.sources[0], death);
        for (const track of [menu, intro, loop, death]) {
            assert.ok(track.buffer.getChannelData(0).some(v => Math.abs(v) > .001));
        }
        for (const [elapsedTime, score, delay] of [[299,50000,4], [300,49999,4], [299,49999,0], [10,0,0]]) {
            game.alive = true;
            await music.update(ctx, game);
            assert.ok(death.stopped);
            Object.assign(game, { alive: false, elapsedTime, score });
            await music.update(ctx, game);
            const [late] = music.sources;
            assert.equal(late.time, ctx.currentTime + delay);
            await music.update(ctx, null);
            assert.ok(late.stopped);
        }
        const pending = music.update(ctx, { alive: true });
        await music.update(ctx, null);
        await pending;
        assert.equal(music.sources.length, 1);
        assert.equal(music.sources[0].buffer, menu.buffer);
    } finally {
        globalThis.fetch = original;
    }
});
