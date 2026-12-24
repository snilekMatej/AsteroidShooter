const names = ["asteroid_hit", "asteroid_kill", "laser_shoot", "no_ammo", "player_hit",
    "player_death"];

export class Sounds {
    buffers = new Map();
    active = new Map();

    volume = 1;

    setVolume(value) {
        this.volume = value;
        if (this.output) this.output.gain.setTargetAtTime(value, this.context.currentTime, .01);
    }

    stop(name) {
        for (const [source, effect] of this.active) {
            if (name && name !== effect) continue;
            source.stop();
            this.active.delete(source);
        }
    }

    // Called directly from the menu gesture so browsers allow playback.
    async unlock() {
        if (!window.AudioContext) return;
        try {
            this.context ??= new AudioContext();
            const ctx = this.context;
            if (ctx.state === "suspended") await ctx.resume();
            return ctx;
        } catch (error) {
            console.warn("Audio unavailable", error);
        }
    }

    async enable() {
        const ctx = await this.unlock();
        if (!ctx) return;
        try {
            await Promise.all(names.map(async name => {
                if (this.buffers.has(name)) return;
                try {
                    const url = new URL(`../assets/sounds/${name}.wav`, import.meta.url);
                    const response = await fetch(url);
                    if (!response.ok) throw new Error(response.statusText);
                    this.buffers.set(name, await ctx.decodeAudioData(await response.arrayBuffer()));
                } catch (error) {
                    console.warn("Sound unavailable", name, error);
                }
            }));
        } catch (error) {
            console.warn("Audio unavailable", error);
        }
    }

    play(name) {
        const buffer = this.buffers.get(name);
        if (!buffer || this.context.state !== "running") return;
        const source = this.context.createBufferSource();
        source.buffer = buffer;
        this.active.set(source, name);
        source.onended = () => this.active.delete(source);
        if (!this.output) {
            this.output = this.context.createGain();
            this.output.gain.value = this.volume;
            this.output.connect(this.context.destination);
        }
        source.connect(this.output);
        source.start();
    }
}
