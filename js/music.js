// RSM1: four-byte signature followed by zlib-compressed project JSON.
const tracks = {
    menu: "MENU_SS-SN", intro: "GAMEPLAY_IN-SN",
    loop: "GAMEPLAY_LOOP-SN", death: "PIRATE-SN"
};

export async function readTrack(response) {
    if (!response.ok) throw new Error(response.statusText);
    const file = await response.blob();
    if (await file.slice(0, 4).text() !== "RSM1") throw new Error("Invalid RSM signature");
    const stream = file.slice(4).stream().pipeThrough(new DecompressionStream("deflate"));
    return new Response(stream).json();
}

// The four SN exports use only the pulse channel. Match the editor's
// phase reset, two-millisecond edge fades, per-channel level and clipping.
export function renderTrack(ctx, project) {
    const rate = 44100;
    const step = rate * 15 / project.bpm;
    const order = project.order.trim().split(/\s+/).flatMap(token => {
        const [name, count = 1] = token.split("*");
        return Array(Number(count)).fill(name);
    });
    const length = name => 16 * (project.bars?.[name] ?? 1);
    const steps = order.reduce((sum, name) => sum + length(name), 0);
    const buffer = ctx.createBuffer(1, Math.round(steps * step), rate);
    const out = buffer.getChannelData(0);
    let offset = 0;
    for (const name of order) {
        project.patterns[name].forEach((notes, lane) => {
            const [wave, volume, muted] = project.channels[lane];
            if (muted || !notes.length) return;
            if (wave !== "Pulse") throw new Error("Unsupported SN waveform: " + wave);
            for (const [start, pitch, duration] of notes) {
                const first = Math.round((offset + start) * step);
                const frames = Math.round((offset + start + duration) * step) - first;
                const edge = Math.floor(Math.min(frames / 2, rate / 500));
                const frequency = 440 * 2 ** ((pitch - 69) / 12);
                for (let i = 0; i < frames; i++) {
                    const gain = Math.min(1, i / (edge - 1), (frames - 1 - i) / (edge - 1));
                    const sample = (i * frequency / rate) % 1 < .5 ? 1 : -1;
                    out[first + i] += sample * gain * volume / 300;
                }
            }
        });
        offset += length(name);
    }
    for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i]));
    return buffer;
}

export class Music {
    sources = [];
    volume = 1;

    setVolume(value) {
        this.volume = value;
        this.applyVolume();
    }

    applyVolume() {
        if (!this.output) return;
        // Keep both gameplay tracks at 66% of their original menu-matched gain.
        const trim = { menu: 1, play: 16.6 * .66, death: 4 };
        const level = this.volume * trim[this.scene];
        this.output.gain.setTargetAtTime(level, this.ctx.currentTime, .01);
    }
    buffers = new Map();

    load(key) {
        if (!this.buffers.has(key)) {
            const url = new URL(`../assets/music/${tracks[key]}.rsm`, import.meta.url);
            this.buffers.set(key, fetch(url).then(readTrack).then(p => renderTrack(this.ctx, p))
                .catch(error => {
                    this.buffers.delete(key);
                    console.warn("Music unavailable", key, error);
                    return null;
                }));
        }
        return this.buffers.get(key);
    }

    start(buffer, when, loop) {
        if (!buffer) return;
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = loop;
        source.connect(this.output);
        source.start(when);
        this.sources.push(source);
    }

    // Only change music on transitions. A new scene invalidates pending loads
    // and stops even sources scheduled for a future audio-clock time.
    update(ctx, game) {
        if (!ctx || ctx.state !== "running") return;
        const scene = !game ? "menu" : game.alive ? "play" : "death";
        if (scene === this.scene && game === this.game) return;
        this.ctx = ctx;
        this.scene = scene;
        if (!this.output) {
            this.output = ctx.createGain();
            this.output.gain.value = 0;
            this.output.connect(ctx.destination);
        }
        this.applyVolume();
        this.game = game;
        return this.transition(scene, game).catch(error => console.warn("Music unavailable", error));
    }

    async transition(scene, game) {
        const ctx = this.ctx;
        for (const source of this.sources) source.stop();
        this.sources = [];
        const request = this.sources;
        const now = ctx.currentTime;
        if (scene === "play") {
            const [intro, loop] = await Promise.all([this.load("intro"), this.load("loop")]);
            if (this.sources !== request) return;
            const start = ctx.currentTime + .02;
            this.start(intro, start, false);
            this.start(loop, start + (intro?.duration ?? 0), true);
            this.load("death");
        } else {
            const delay = scene === "death" && (game.elapsedTime >= 300 || game.score >= 50000) ? 4 : 0;
            const buffer = await this.load(scene);
            if (this.sources === request) this.start(buffer, Math.max(ctx.currentTime, now + delay), scene === "menu");
        }
    }
}
