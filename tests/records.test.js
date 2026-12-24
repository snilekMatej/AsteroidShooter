import test from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "node:fs";
import { request } from "node:http";
import { once } from "node:events";
import { Game } from "../js/game.js";
import { Profiles } from "../js/profiles.js";
import { Menu } from "../js/menu.js";
import { gameServer } from "../server.js";
import { Leaderboard } from "../js/leaderboard.js";

test("guest awards survive R and menu returns until the pilot changes names", () => {
    const profiles = new Profiles({getItem:()=>null});
    const game = new Game(null,{}, {wasPressed:key=>key==="KeyR"});
    game.achievements = profiles.current.awards;
    game.achievements.add(3);
    game.alive = false;
    game.deathTime = 10;
    game.update(.01);
    assert.ok(game.alive);
    assert.ok(game.achievements.has(3));
    profiles.select(" ");
    assert.ok(profiles.current.awards.has(3));
    profiles.select("Pilot");
    assert.equal(profiles.current.awards.size,0);
    profiles.select("");
    assert.equal(profiles.current.awards.size,0);
});

test("guest scores never leave the browser", async () => {
    const name = "?ANONYM?";
    const guest = { gamesPlayed:5, best:99999 };
    const board = new Leaderboard({length:1,key:()=>"asteroidShooter.player.v1."+name,
        getItem:()=>JSON.stringify(guest)});
    const original = globalThis.fetch;
    const calls = [];
    globalThis.fetch = async (url,options) => { calls.push([url.search,options.method]); return {ok:false}; };
    try {
        await board.refresh(name,guest,true);
        assert.equal(calls.length,0);
        await board.refresh(name,guest);
        assert.deepEqual(calls,[["",undefined]]);
        assert.equal(board.local.size,0);
        assert.equal(board.data.rank,0);
    } finally { globalThis.fetch = original; }
});

test("DOS crosshair and speed-scaled spawn clock with one extra rock per hard frame", () => {
    const g = new Game({line(...args){assert.equal(args[4],"#55FF55");}}, {}, {});
    g.drawCroshair();
    g.asteroids = [];
    g.spawnTimer = 1;
    g.speed *= 2;
    g.handleSpawning(.1);
    assert.equal(g.spawnTimer,.8);
    g.settings.difficulty = "Hard";
    g.handleSpawning(.01);
    g.handleSpawning(.01);
    assert.equal(g.asteroids.length,2);
});

test("profile snapshots retain personal maxima and resetting only clears score", () => {
    const map = new Map();
    const storage = { getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v) };
    const profiles = new Profiles(storage);
    const game = new Game(null,{ammo:1},{isKeyDown:()=>false,wasPressed:()=>false});
    game.asteroids = [];
    game.spawnTimer = 20;
    game.update(2);
    game.shoot();
    game.update(1);
    game.ammo = 1;
    game.update(1);
    assert.equal(game.longestWithoutShooting,2);
    assert.equal(game.longestWithoutHit,4);
    game.asteroidsDestoryed = 7;
    profiles.current.gamesPlayed++;
    profiles.recordRun(game);
    profiles.recordRun(game);
    const restored = new Profiles(storage);
    const p = restored.current;
    assert.equal(p.gamesPlayed,1);
    assert.equal(p.longestSurvival,4);
    assert.equal(p.highestSpeed,300);
    assert.equal(p.highestKills,7);
    assert.equal(p.longestWithoutShooting,2);
    assert.equal(p.longestWithoutHit,4);
    assert.equal(p.best,Math.floor(game.score));
    const m = new Menu(p.awards);
    m.best = p.best;
    m.activate("stats");
    m.activate("resetBest");
    assert.equal(m.activate("cancel"),undefined);
    m.activate("resetBest");
    assert.equal(m.activate("erase"),"clearBest");
});

test("zero best offers a confirmed reset for the selected pilot only", () => {
    const map = new Map();
    const storage = { getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v) };
    const profiles = new Profiles(storage);
    profiles.select("Bob");
    profiles.recordBest(42);
    profiles.select("Alice");
    const empty = { ...profiles.current, awards:new Set() };
    Object.assign(profiles.current,{seen:true,gamesPlayed:4,longestWithoutHit:7,longestWithoutShooting:5});
    profiles.current.awards.add(2);
    profiles.save();
    const menu = new Menu(profiles.current.awards);
    menu.activate("stats");
    menu.activate("resetBest");
    assert.equal(menu.activate("cancel"),undefined);
    menu.activate("resetBest");
    assert.equal(menu.activate("erase"),"clearAll");
    profiles.resetAll();
    assert.deepEqual(new Profiles(storage).current,empty);
    profiles.select("Bob");
    assert.equal(profiles.current.best,42);
    profiles.select("Alice");
    assert.deepEqual(profiles.current,empty);
});

test("shots and impacts restart independent streaks, including on unlimited hull", () => {
    const game = new Game(null,{health:Infinity,ammo:10},{isKeyDown:()=>false,wasPressed:()=>false});
    game.asteroids = [];
    game.spawnTimer = 100;
    game.update(1);
    game.shoot();
    game.asteroids.push({x:1,y:0,z:0,health:1});
    game.update(2);
    game.update(4);
    assert.equal(game.longestWithoutShooting,6);
    assert.equal(game.longestWithoutHit,4);
    game.restart();
    assert.equal(game.longestWithoutShooting,0);
    assert.equal(game.longestWithoutHit,0);
});

test("shared board persists, caps pilots at 1000 and returns top 100 with personal gaps", async () => {
    const dir = mkdtempSync(join(tmpdir(),"shooter-"));
    const file = join(dir,"scores.json");
    writeFileSync(file,JSON.stringify([["?ANONYM?",99999],...Array.from({length:999},(_,i)=>["Pilot"+i,1000-i])]));
    let server;
    async function start() {
        server = gameServer(file).listen(0,"127.0.0.1");
        await once(server,"listening");
    }
    function api(name,score) {
        return new Promise((resolve,reject) => {
            const req = request({hostname:"127.0.0.1",port:server.address().port,
                path:"/api/scores"+(name ? "?name="+encodeURIComponent(name) : ""),method:score===undefined?"GET":"POST",
                headers:{"Content-Type":"application/json"}}, res=>{
                let body="";
                res.on("data",b=>body+=b);
                res.on("end",()=>resolve(body ? JSON.parse(body) : res.statusCode));
            });
            req.on("error",reject);
            req.end(score===undefined?undefined:JSON.stringify({score}));
        });
    }
    try {
        await start();
        assert.equal(await api("?ANONYM?",999999),400);
        assert.equal(await api(null,999999),400);
        const view = await api(null);
        assert.equal(view.rank,0);
        assert.equal(view.count,999);
        assert.deepEqual(view.rows[0],["Pilot0",1000]);
        const data = await api("Ace",1);
        assert.equal(data.rank,1000);
        assert.equal(data.rows.length,100);
        assert.equal(data.toFirst,999);
        assert.equal(data.toTop,900);
        assert.equal((await api("New",9000)).rank,0);
        assert.equal(await api("Ace",-50),400);
        assert.equal((await api("Ace",5000)).rank,1);
        await api("Ace",10);
        await new Promise(resolve=>server.close(resolve));
        await start();
        assert.deepEqual((await api("Other")).rows[0],["Ace",5000]);
    } finally {
        server?.close();
        unlinkSync(file);
        rmdirSync(dir);
    }
});
