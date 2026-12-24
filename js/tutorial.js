import { keyName } from "./preferences.js";
import { Game } from "./game.js";
import { Config } from "./config.js";
import { Asteroid } from "./asteroid.js";

const directions = [["KeyA","ArrowLeft"], ["KeyD","ArrowRight"],
    ["KeyW","ArrowUp"], ["KeyS","ArrowDown"]];

export class Tutorial extends Game {
    get trackAchievements() { return false; }

    constructor(renderer, settings, input) {
        super(renderer, { ...settings, health: 5, ammo: Infinity }, input);
        this.speed = 0;
        // Azimuth, elevation (radians), HP. Climb left, then turn up and right.
        const targets = [[-.32, 0, 1], [-.94, .20, 1], [-.49, .68, 3]];
        this.asteroids = targets.map(([azimuth, elevation, hp]) => {
            const horizontal = 250 * Math.cos(elevation);
            return new Asteroid(horizontal * Math.cos(azimuth), horizontal * Math.sin(azimuth),
                250 * Math.sin(elevation), hp);
        });
        this.keys = new Set();
        this.held = 0;
        this.hits = 0;
        this.phase("steer");
    }

    phase(name) {
        this.stage = name;
        this.age = 0;
    }

    update(dt) {
        if (this.paused) return;
        if (this.input.wasPressed("Escape")) return "menu";
        this.age += dt;
        if (this.age >= 3 - 1e-9) {
            switch (this.stage) {
                case "shot": this.phase("second"); break;
                case "limited": this.phase("last"); break;
                case "hot": this.phase("reload"); break;
                case "reload": this.phase("drop"); break;
                case "drop":
                    this.departure = this.elapsedTime;
                    this.phase("speedup");
                    break;
                case "speedup": this.phase("brown"); break;
                case "damage": this.phase("gray"); break;
            }
        }
        return super.update(dt);
    }

    handleDifficulty(dt) {
        this.elapsedTime += dt;
        if (this.departure === undefined) return;
        const u = Math.min(1, (this.elapsedTime - this.departure) / 3);
        this.speed = 150 * u*u * (3 - 2*u);
    }

    handleMovement(dt) {
        super.handleMovement(dt);
        if (this.stage !== "steer") return;
        let down = false;
        directions.forEach((pair,i) => {
            if (pair.some(k => this.input.isKeyDown(k))) down = true;
            if (pair.some(k => this.input.isKeyDown(k) || this.input.wasPressed(k))) this.keys.add(i);
        });
        this.held = down ? this.held + dt : 0;
        if (this.keys.size === 4 || this.held >= .5) this.phase("aim");
    }

    handleAsteroids(dt) {
        if (this.departure !== undefined) return super.handleAsteroids(dt);
        // Turning past a stationary rock must never count as a collision.
        this.asteroids = this.asteroids.filter(rock => {
            if (rock.health > 0) return true;
            rock.updateExplosion(dt);
            return rock.health > -Config.EXPLOSION_FRAMES;
        });
    }

    handleAmmo(dt) {
        if (this.asteroidsDestoryed >= 2 && this.stage !== "limited") super.handleAmmo(dt);
    }

    handleShooting(dt) {
        if (!["aim","shoot","second","last"].includes(this.stage)) return;
        const target = this.target();
        if (this.stage === "aim" && target) {
            this.phase("shoot");
            return;
        }
        if (this.stage === "aim" || (this.stage === "shoot" && !target)) return;
        if (this.stage === "shoot" && !this.input.wasPressed("Space") && !this.fired) return;
        const before = this.asteroidsDestoryed;
        super.handleShooting(dt);
        this.fired = Number.isFinite(this.panel.lastShot);
        if (this.asteroidsDestoryed === before) return;
        if (before === 0) {
            this.phase("shot");
        } else if (before === 1) {
            this.settings.ammo = this.ammo = 3;
            this.ammoTimer = 0;
            this.phase("limited");
        } else {
            // Demonstrate a full heat cycle even when the last rock took only one shot.
            this.ammo = this.ammoTimer = 0;
            this.panel.hot = true;
            this.phase("hot");
        }
    }

    handleSpawning(dt) {
        if (this.departure === undefined) return;
        const brown = this.hits === 0;
        const start = this.asteroids.length;
        super.handleSpawning(dt);
        if (brown) {
            for (let i=start; i<this.asteroids.length; i++) {
                this.asteroids[i].health = this.asteroids[i].initialHealth = 1;
            }
        }
    }

    acceptImpact(rock) {
        if (this.stage !== "brown" && this.stage !== "gray") return false;
        if (this.stage === "gray" && rock.health === 1) {
            this.reminderUntil = this.elapsedTime + 2;
            return false;
        }
        this.hits++;
        this.lastDamage = rock.health;
        this.phase("damage");
        return true;
    }

    restartAfterDeath() {} // Only Space returns from the final lesson.

    drawDeathMessage(r) {
        this.caption(r,"AT 0 HP, THE GAME IS OVER",145,"#FFFF55");
        this.caption(r,"Press " + keyName(this.input,"Space") + " to go to menu",196,"#FFFFFF");
    }

    caption(r, line, y, color) {
        const width = line.length * Config.FONT_CELL.width + 8;
        r.rect(230-width/2,y-8,width,17,"#000000");
        r.text(line,230,y,color);
    }

    instructions() {
        const target = this.target();
        const hp = target?.initialHealth === 3 ? "GRAY ROCK: " + target.health + " HP LEFT" : "";
        const fire = keyName(this.input,"Space");
        switch (this.stage) {
            case "steer": {
                const keys = ["KeyW","KeyA","KeyS","KeyD"].map(k => keyName(this.input,k)).join(" ");
                return ["STEER WITH " + keys + " OR ARROWS"];
            }
            case "aim": return ["AIM AT AN ASTEROID"];
            case "shoot":
            case "second":
            case "last":
                if (!this.ammo) return ["WAIT FOR AUTO-RELOAD"];
                if (hp) return ["GRAY ROCKS CAN TAKE 3 HITS", hp + (this.fired ? "" : " - " + fire)];
                if (this.stage === "shoot") return [target ? "PRESS " + fire + " TO SHOOT" : "AIM AT A ROCK TO FIRE"];
                return [this.stage === "second" ? "DESTROY A SECOND ROCK" : "DESTROY THE LAST ROCK"];
            case "shot": return ["ONE SHOT DEALS 1 HP OF DAMAGE"];
            case "limited": return ["AMMO IS LIMITED. CHECK THE BAR."];
            case "hot": return ["WEAPONS OVERHEATED", "LOOK AT THE RED GUN TIPS"];
            case "reload": return ["AUTO-RELOAD: +2 EVERY 5 SEC", "WATCH THE GREEN GUN LIGHTS"];
            case "drop": return ["A 3 HP ROCK HAS A 50% CHANCE", "TO DROP 1 EXTRA ROUND"];
            case "speedup": return (this.age + 1e-9) % 1 < .5 ? ["SPEEDUP"] : [];
            case "brown": return ["FLY INTO A BROWN ROCK"];
            case "damage": return ["IMPACT COST " + this.lastDamage + " HULL HP", this.hits === 1 ? "CHECK YOUR HULL ON THE RIGHT" : "GRAYER ROCKS DO MORE DAMAGE"];
            case "gray": {
                const lines = [this.hits === 1 ? "FLY INTO A GRAY ROCK" : "HIT ONE MORE GRAY ROCK"];
                if (this.elapsedTime < this.reminderUntil) lines.push("BROWN HIT IGNORED. HULL SAFE.");
                return lines;
            }
        }
    }

    draw() {
        super.draw();
        if (!this.alive) return;
        const r = this.renderer;
        const lines = this.instructions();
        lines.forEach((line,i) => {
            const y = 34+i*17;
            this.caption(r,line,y,this.stage === "speedup" ? "#FF5555" : i ? "#FFFFFF" : "#FFFF55");
        });
        if (this.departure !== undefined) return;
        const live = this.asteroids.filter(a => a.health > 0);
        if (!live.length || live.some(a => this.isVisible(a))) return;
        const nearest = live.reduce((a,b) => a.x > b.x ? a : b);
        const horizontal = Math.abs(nearest.y) >= Math.abs(nearest.z);
        const dx = horizontal ? (nearest.y < 0 ? -1 : 1) : 0;
        const dy = horizontal ? 0 : (nearest.z > 0 ? -1 : 1);
        const x = 230 + dx*180, y = 160 + dy*85;
        for (let i=0; i<=6; i++) {
            for (const side of [-1,1]) {
                r.rect(x-i*dx+side*i*dy,y-i*dy+side*i*dx,2,2,"#FFFF55");
            }
        }
    }
}
