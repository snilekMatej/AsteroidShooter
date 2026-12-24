import { anonymous } from "./profiles.js";

export const maxPlayers = 1000;
export const pageSize = 10;

export function rankings(scores, name) {
    const rows = [...scores].filter(([player]) => player !== anonymous)
        .sort(([a,x],[b,y]) => y-x || a.localeCompare(b));
    const rank = rows.findIndex(([player]) => player === name) + 1;
    return {
        rows: rows.slice(0,100), rank, count: rows.length,
        toFirst: rank ? rows[0][1] - rows[rank-1][1] : null,
        toTop: rank > 100 ? rows[99][1] - rows[rank-1][1] : 0
    };
}

export class Leaderboard {
    page = 0;
    connected = false;
    local = new Map();
    data = rankings(this.local, "");
    version = 0;

    constructor(storage) {
        this.storage = storage;
        try {
            for (let i=0; i<storage.length; i++) {
                const key = storage.key(i);
                const prefix = "asteroidShooter.player.v1.";
                if (!key.startsWith(prefix) || key === prefix + anonymous) continue;
                const p = JSON.parse(storage.getItem(key));
                if (p?.gamesPlayed || p?.best) this.local.set(key.slice(prefix.length), p.best || 0);
            }
        } catch { /* Session-only profiles still work. */ }
    }

    async refresh(name, profile, submit = false) {
        const guest = name === anonymous;
        if (guest && submit) return;
        const version = ++this.version;
        if (!guest && (profile.gamesPlayed || profile.best)) this.local.set(name, profile.best);
        this.data = rankings(this.local,name);
        this.connected = false;
        this.page = 0;
        try {
            const url = new URL("../api/scores",import.meta.url);
            if (!guest) url.searchParams.set("name",name);
            const write = submit && (profile.best || profile.gamesPlayed);
            const response = await fetch(url,write ? {
                method:"POST", headers:{"Content-Type":"application/json"},
                body: JSON.stringify({score:profile.best}), keepalive:true
            } : {cache:"no-store"});
            if (!response.ok) return;
            const result = await response.json();
            if (version !== this.version || !Array.isArray(result.rows)) return;
            this.data = result;
            this.connected = true;
        } catch { /* Static hosting uses the browser's own scores. */ }
    }
}
