const storageKey = "asteroid-shooter.controls.v1";
export const actions = {
    KeyW: "UP", KeyA: "LEFT", KeyS: "DOWN", KeyD: "RIGHT",
    Space: "FIRE / MENU", KeyR: "RESTART", KeyP: "PAUSE"
};
const defaults = Object.fromEntries(Object.keys(actions).map(code => [code, code]));
const allowed = /^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight|Enter|Numpad[0-9])$/;

export function keyName(input, action) {
    const code = input.bindings?.[action] ?? action;
    return code.replace(/^(Key|Digit)/, "").replace("Numpad","N")
        .replace("Control","Ctrl").replace("Left","-L").replace("Right","-R").toUpperCase();
}

export class Preferences {
    music = 100;
    sound = 100;
    muted = false;
    bindings = { ...defaults };
    notice = "";
    capture = null;

    constructor(storage, player = "") {
        this.storage = storage;
        try {
            const saved = JSON.parse(storage?.getItem(storageKey) ?? "{}");
            for (const id of ["music", "sound"]) {
                if (Number.isInteger(saved[id]) && saved[id] >= 0 && saved[id] <= 100) this[id] = saved[id];
            }
            this.muted = saved.muted === true;
            this.legacy = saved.bindings;
        } catch { /* Invalid or blocked storage: use defaults. */ }
        this.layouts = new Map();
        this.selectPlayer(player);
    }

    selectPlayer(player) {
        this.player = player;
        this.capture = null;
        this.notice = "";
        if (!this.layouts.has(player)) {
            let layout = this.legacy;
            if (player) {
                try {
                    layout = JSON.parse(this.storage?.getItem(storageKey+"."+player) ?? "null") ?? layout;
                } catch { /* Use the original browser layout. */ }
            }
            // Older pilots may already use P. Keep their keys and use a free default.
            if (layout && !layout.KeyP) {
                const used = Object.values(layout);
                layout = { ...layout, KeyP: used.includes("KeyP")
                    ? Object.keys(actions).find(code => !used.includes(code)) : "KeyP" };
            }
            const keys = Object.keys(actions).map(id => layout?.[id]);
            const valid = keys.every(k => typeof k === "string" && allowed.test(k)) && new Set(keys).size === keys.length;
            this.layouts.set(player, valid ? layout : defaults);
        }
        // Input holds a reference to this object across profile switches.
        for (const id of Object.keys(actions)) this.bindings[id] = this.layouts.get(player)[id];
    }

    save() {
        const { music, sound, muted, player } = this;
        const layout = { ...this.bindings };
        this.layouts.set(player, layout);
        try {
            if (player) this.storage?.setItem(storageKey+"."+player, JSON.stringify(layout));
            else this.legacy = layout;
            this.storage?.setItem(storageKey, JSON.stringify({ music, sound, muted, bindings: this.legacy }));
        } catch { this.notice = "SESSION ONLY - STORAGE UNAVAILABLE"; }
    }

    musicShortcut(event) {
        return event.code === "KeyM" && !event.ctrlKey && !event.metaKey && !event.altKey &&
            (event.shiftKey || !Object.values(this.bindings).includes("KeyM"));
    }

    toggleMusic() {
        this.muted = !this.muted;
        this.save();
    }

    setVolume(id, percent) {
        this[id] = Math.max(0, Math.min(100, Math.round(percent)));
        if (id === "music") this.muted = false;
        this.save();
    }

    bind(code) {
        const action = this.capture;
        if (code === "Escape") {
            this.capture = null;
            this.notice = "";
            return;
        }
        if (!allowed.test(code)) {
            this.notice = "USE A-Z, 0-9, ENTER, SPACE, CTRL OR SHIFT";
            return;
        }
        // Swap occupied keys so every action remains reachable.
        const other = Object.keys(actions).find(id => this.bindings[id] === code);
        if (other) this.bindings[other] = this.bindings[action];
        this.bindings[action] = code;
        this.capture = null;
        this.notice = other && other !== action ? "KEYS SWAPPED" : "";
        this.save();
    }

    resetKeys() {
        Object.assign(this.bindings, defaults);
        this.capture = null;
        this.notice = "DEFAULT KEYS RESTORED";
        this.save();
    }
}

export const sliderX = 162, sliderWidth = 160;
export function optionRows(page) {
    const ids = page === "keyboard" ? [...Object.keys(actions), "defaults", "back"] :
        ["fullscreen", "music", "sound", "mute", "keyboard", "back"];
    const gap = page === "keyboard" ? 24 : 35;
    return ids.map((id, i) => [id, 64, 51 + gap*i, 332, gap-4]);
}

export function drawOption(r, prefs, id, cy, ink) {
    if (id === "music" || id === "sound") {
        const x = sliderX, w = sliderWidth, fill = Math.round(prefs[id]*w/100);
        r.text(id.toUpperCase(), 109, cy, ink);
        r.rect(x, cy-2, w, 5, "#555555");
        if (fill) r.rect(x, cy-2, fill, 5, ink);
        r.rect(x+fill-2, cy-6, 5, 13, "#FFFFFF");
        r.text(id === "music" && prefs.muted ? "MUTE" : prefs[id]+"%", 361, cy, ink);
    } else if (id in actions) {
        r.text(actions[id], 140, cy, ink);
        r.text(prefs.capture === id ? "PRESS KEY" : keyName(prefs,id), 316, cy, "#FFFFFF");
    } else {
        const text = {
            fullscreen: "FULLSCREEN   " + (globalThis.document?.fullscreenElement ? "ON" : "OFF"),
            mute: "MUSIC   " + (prefs.muted ? "OFF" : "ON"),
            keyboard: "KEYBOARD CONFIG", defaults: "RESTORE DEFAULT KEYS", back: "BACK"
        };
        r.text(text[id], 230, cy, ink);
    }
}
