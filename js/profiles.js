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
            const profile = { awards: new Set(), seen: false, best: 0, longestSurvival: 0,
                highestKills: 0, highestSpeed: 0, longestCool: 0, gamesPlayed: 0 };
            try {
                const data = JSON.parse(this.read(this.key));
                const ids = this.name === anonymous ? [] : data?.awards;
                for (const id of ids || []) {
                    // Legacy slot B rewarded five minutes at one hull.
                    if (id === 10 && !data.interceptionAward) continue;
                    if (Number.isInteger(id) && awards[id]) profile.awards.add(id);
                }
                profile.seen = data?.seen === true;
                for (const field of Object.keys(profile)) {
                    if (typeof profile[field] === "number" && Number.isFinite(data?.[field]) && data[field] >= 0)
                        profile[field] = field === "best" ? Math.floor(data[field]) : data[field];
                }
            } catch { this.unavailable = true; }
            this.cache.set(this.name, profile);
        }
        this.current = this.cache.get(this.name);
    }

    recordBest(score) {
        const best = Math.floor(score);
        if (!Number.isFinite(best) || best <= this.current.best) return;
        this.current.best = best;
        this.save();
    }

    recordRun(game) {
        const p = this.current;
        p.best = Math.max(p.best, Math.floor(game.score));
        p.longestSurvival = Math.max(p.longestSurvival, game.elapsedTime);
        p.highestKills = Math.max(p.highestKills, game.asteroidsDestoryed);
        p.highestSpeed = Math.max(p.highestSpeed, Math.floor(game.peakSpeed));
        p.longestCool = Math.max(p.longestCool, game.longestCool);
        this.save();
    }

    save() {
        try {
            this.storage.setItem(this.key, JSON.stringify({
                ...this.current, interceptionAward: true,
                awards: this.name === anonymous ? [] : [...this.current.awards]
            }));
            this.storage.setItem(prefix+"active",this.name);
        } catch { this.unavailable = true; }
    }
}
