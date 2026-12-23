import { Config, menuSettings } from "./config.js";
import { awards } from "./diodes.js";

const fields = ["color", "difficulty", "health", "ammo"];
const labels = ["COLOR", "DIFF", "HP", "AMMO"];
const cut = 7;

function button(r, x, y, w, h, ink) {
    for (let row = 0; row < h; row++) {
        const left = x + Math.max(0, cut - row);
        const right = x+w-1 - Math.max(0, cut - (h-1-row));
        if (row === 0 || row === h-1) r.rect(left,y+row,right-left+1,1,ink);
        else {
            r.rect(left,y+row,1,1,ink);
            r.rect(left+1,y+row,right-left-1,1,black);
            r.rect(right,y+row,1,1,ink);
        }
    }
}
const black = "#000000", grey = "#AAAAAA", dark = "#555555", white = "#FFFFFF";
const cyan = "#55FFFF", teal = "#00AAAA", yellow = "#FFFF55", red = "#FF5555";
const totalWeight = Config.STAR_WEIGHTS.reduce((a,b) => a+b, 0);

function star(r, x, y, color) {
    // One half-width per scanline of the pixel star.
    [0,0,1,1,2,7,6,5,4,4,4,5,5,5].forEach((w, i) => {
        const notch = Math.max(0, i - 10);
        r.rect(x - w, y + i, w*2 + 1, 1, color);
        if (notch) r.rect(x - notch + 1, y + i, notch*2 - 1, 1, black);
    });
}

export class Menu {
    constructor(saved, { host = true, taken = new Set() } = {}) {
        this.saved = saved;
        this.name = "?ANONYM?";
        this.seen = false;
        this.host = host;
        this.taken = taken;
        this.selection = {};
        this.focus = "start";
        this.page = "main";
        this.message = "";
        this.stars = Array.from({ length: 420 }, () => {
            const s = {};
            this.spawn(s);
            s.x *= Math.random();
            return s;
        });
        if (taken.has(this.settings.color)) this.cycle("color", 1);
    }

    spawn(s) {
        s.x = 1;
        s.y = (Math.random() - .5) * Config.WIDTH / Config.FOCAL_LENGTH;
        s.z = (Math.random() - .5) * Config.HEIGHT / Config.FOCAL_LENGTH;
        let roll = Math.random() * totalWeight;
        s.tile = Config.STAR_WEIGHTS.findIndex(weight => (roll -= weight) < 0);
    }

    get settings() { return menuSettings(this.selection); }

    cycle(field, direction) {
        if (!this.host && field !== "color") return;
        const options = Object.keys(Config.MENU[field]);
        const index = options.indexOf(this.selection[field] ?? options[0]);
        for (let n = 1; n <= options.length; n++) {
            const value = options[(index + direction*n + options.length) % options.length];
            if (field === "color" && this.taken.has(Config.MENU.color[value])) continue;
            this.selection[field] = value;
            break;
        }
    }

    controls() {
        if (this.page === "warning") return [["tutorial",82,174,140,30],["skip",238,174,140,30]];
        if (this.page === "name") return [["apply",112,177,112,28],["cancel",236,177,112,28]];
        if (this.page === "reset") return [["cancel",112,169,112,30], ["confirm",236,169,112,30]];
        if (this.page === "awards") return [["back",150,279,160,27]];
        return [
            ...fields.map((field,i) => [field,38,111+i*31,136,24]),
            ["start",104,249,252,34],
            ["tutorial",162,289,136,24],
            ["name",246,111,176,31],
            ...awards.map((_,i) => [i,62+i*24,4,24,24]),
            ["reset",383,4,26,24]
        ];
    }

    hit(x, y) {
        return this.controls().find(([id,a,b,w,h]) => {
            const dx = Math.floor(x-a), dy = Math.floor(y-b);
            if (dx < 0 || dy < 0 || dx >= w || dy >= h) return false;
            return typeof id === "number" || id === "reset" ||
                (dx+dy >= cut && dx+dy <= w+h-2-cut);
        })?.[0];
    }

    move(step) {
        const ids = this.controls().map(c => c[0]);
        this.focus = ids[(ids.indexOf(this.focus) + step + ids.length) % ids.length];
    }

    activate(id, direction = 1) {
        if (id === undefined) return;
        this.focus = id;
        if (fields.includes(id)) this.cycle(id, direction);
        else if (typeof id === "number") {
            this.page = "awards";
            this.focus = "back";
        } else if (id === "name") {
            this.page = "name";
            this.draft = this.name === "?ANONYM?" ? "" : this.name;
            this.replaceName = true;
            this.focus = "apply";
        } else if (id === "apply") {
            this.page = "main";
            this.focus = "start";
            return "rename";
        } else if (id === "tutorial" || id === "skip") {
            this.page = "main";
            this.focus = "start";
            return id === "skip" ? "start" : "tutorial";
        } else if (id === "reset") {
            this.page = "reset";
            this.focus = "cancel";
        } else if (id === "start") {
            if (!this.host || this.taken.has(this.settings.color)) return;
            if (this.seen) return "start";
            this.page = "warning";
            this.focus = "tutorial";
        } else {
            this.page = "main";
            this.focus = "start";
            if (id === "confirm") return "clear";
        }
    }

    draw(r, dt) {
        r.clear(black);
        for (const s of this.stars) {
            s.x -= dt * .22;
            if (s.x <= 0 || Math.abs(s.y) * Config.FOCAL_LENGTH > s.x * Config.WIDTH/2 ||
                Math.abs(s.z) * Config.FOCAL_LENGTH > s.x * Config.HEIGHT/2) this.spawn(s);
        }
        r.starfield(this.stars);
        const box = (x,y,w,h,ink) => {
            r.rect(x,y,w,h,ink);
            r.rect(x+1,y+1,w-2,h-2,black);
        };
        if (this.page === "warning") {
            box(60,98,340,125,teal);
            r.text("FIRST FLIGHT?",230,124,yellow,2);
            r.text("Try the cockpit tutorial before launch.",230,151,white);
        } else if (this.page === "name") {
            box(68,95,324,128,teal);
            r.text("PLAYER NAME  /  12 CHARACTERS",230,115,cyan);
            r.text(this.draft || "_",230,144,this.replaceName ? yellow : white,2);
            r.text("Leave empty for ?ANONYM?",230,165,grey);
        } else if (this.page === "awards") {
            box(46,8,368,303,teal);
            r.text("ACHIEVEMENTS",230,29,yellow,2);
            awards.forEach((name,i) => {
                const earned = this.saved.has(i);
                star(r,70,46+i*17,earned ? yellow : dark);
                const line = (i+1).toString(16).toUpperCase() + "  " + name;
                r.text(line,89+line.length*4,54+i*17,earned ? yellow : grey);
            });
        } else if (this.page === "reset") {
            box(68,111,324,109,red);
            r.text("CLEAR ALL SAVED ACHIEVEMENTS?",230,139,red);
        } else {
            const focus = this.focus;
            const hint = typeof focus === "number" ? awards[focus] :
                focus === "reset" ? "RESET ACHIEVEMENTS" : this.message || "ACHIEVEMENTS  " + this.saved.size + "/13";
            r.rect(230-hint.length*4-4,28,hint.length*8+8,15,black);
            r.text(hint,230,35,focus === "reset" ? red : grey);
            r.text("ASTEROID SHOOTER",233,74,teal,3);
            r.text("ASTEROID SHOOTER",230,71,white,3);
            r.rect(104,91,252,1,teal);
        }
        for (const [id,x,y,w,h] of this.controls()) {
            const selected = id === this.focus;
            const cx = x+w/2, cy = y+h/2;
            if (typeof id === "number" || id === "reset") {
                if (selected) box(x+1,y+1,w-2,h-2,white);
                star(r,cx,y+4,id === "reset" ? red : this.saved.has(id) ? yellow : dark);
                if (id === "reset") r.text("!",cx,cy,white);
                continue;
            }
            const ink = selected ? yellow : id === "confirm" ? red : teal;
            button(r,x,y,w,h,ink);
            const i = fields.indexOf(id);
            if (i >= 0) {
                const value = (this.selection[id] ?? Object.keys(Config.MENU[id])[0]).split(" ")[0].toUpperCase();
                const prefix = labels[i] + ":";
                r.text(prefix,cx-value.length*4,cy,selected ? yellow : grey);
                r.text(value,cx+prefix.length*4,cy,i === 0 ? this.settings.color : white);
            } else {
                const label = { name: "NAME:" + this.name, apply: "SAVE", skip: "IGNORE", start: "START GAME", cancel: "CANCEL", confirm: "RESET", back: "BACK",
                    tutorial: "TUTORIAL",  }[id];
                r.text(label,cx,cy,selected ? yellow : cyan,id === "start" ? 2 : 1);
            }
        }
    }
}
