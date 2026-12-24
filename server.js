import { createServer } from "node:http";
import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { rankings, maxPlayers } from "./js/leaderboard.js";
import { anonymous } from "./js/profiles.js";

const types = { html:"text/html", css:"text/css", js:"text/javascript",
    png:"image/png", wav:"audio/wav", rsm:"application/octet-stream" };

export function gameServer(file = "scores.json") {
    const scores = new Map(existsSync(file) ? JSON.parse(readFileSync(file,"utf8")) : []);
    if (scores.delete(anonymous)) {
        writeFileSync(file+".tmp",JSON.stringify([...scores]));
        renameSync(file+".tmp",file);
    }
    return createServer(async (req,res) => {
        function reply(status,body="",type="text/plain") {
            res.writeHead(status,{"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
            res.end(body);
        }
        try {
            const url = new URL(req.url,"http://localhost");
            if (url.pathname !== "/api/scores") {
                const path = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
                if (req.method !== "GET" || !/^(index\.html|style\.css|js\/[\w-]+\.js|assets\/ASTEROID_SHOOTER\.png|assets\/[\w-]+\/[\w-]+\.(png|rsm|wav))$/.test(path))
                    return reply(404);
                const data = await readFile(new URL("./"+path,import.meta.url));
                return reply(200,data,types[path.split(".").pop()]);
            }
            const name = url.searchParams.get("name");
            if (name !== null && (!/^[ -~]{1,12}$/.test(name) || name.trim() !== name)) return reply(400);
            if (req.method === "POST") {
                if (!name || name === anonymous) return reply(400);
                if (req.headers["content-type"] !== "application/json" || req.headers["sec-fetch-site"] === "cross-site")
                    return reply(403);
                let body = "";
                for await (const chunk of req) {
                    body += chunk;
                    if (body.length > 128) return reply(413);
                }
                const score = JSON.parse(body)?.score;
                if (!Number.isSafeInteger(score) || score < 0) return reply(400);
                if ((scores.get(name) ?? -1) < score && (scores.has(name) || scores.size < maxPlayers)) {
                    const next = new Map(scores).set(name,score);
                    writeFileSync(file+".tmp",JSON.stringify([...next]));
                    renameSync(file+".tmp",file);
                    scores.set(name,score);
                }
            } else if (req.method !== "GET") return reply(405);
            reply(200,JSON.stringify(rankings(scores,name)),"application/json");
        } catch (error) {
            reply(error.code === "ENOENT" ? 404 : error instanceof SyntaxError ? 400 : 500);
        }
    });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    const port = Number(process.env.PORT || 8080);
    const host = process.env.HOST || "127.0.0.1";
    gameServer().listen(port,host,() => console.log("Asteroid Shooter listening on http://"+host+":"+port));
}
