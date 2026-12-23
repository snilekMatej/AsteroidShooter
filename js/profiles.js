import { awards } from "./diodes.js";

const prefix = "asteroidShooter.";
export const anonymous = "?ANONYM?";
export const playerName = value => value.trim().slice(0,12).trim() || anonymous;

export class Profiles {
    constructor(storage) {
        this.storage = storage;
        this.cache = new Map();
        this.select(this.read(prefix+"active") || anonymous);
    }

    read(key) {
        try { return this.storage.getItem(key); }
        catch { this.unavailable = true; return null; }
    }

    select(value) {
        this.name = playerName(value);
        this.key = prefix + "player.v1." + this.name;
        if (!this.cache.has(this.name)) {
            const profile = { awards: new Set(), seen: false, best: 0 };
            try {
                const data = JSON.parse(this.read(this.key));
                const ids = data?.awards ?? (this.name === anonymous
                    ? JSON.parse(this.read(prefix+"achievements.v1")) : []);
                for (const id of ids || []) {
                    if (Number.isInteger(id) && awards[id]) profile.awards.add(id);
                }
                profile.seen = data?.seen === true;
            } catch { this.unavailable = true; }
            this.cache.set(this.name, profile);
        }
        this.current = this.cache.get(this.name);
    }

    save() {
        try {
            this.storage.setItem(this.key, JSON.stringify({
                awards: [...this.current.awards], seen: this.current.seen
            }));
            this.storage.setItem(prefix+"active",this.name);
        } catch { this.unavailable = true; }
    }
}
