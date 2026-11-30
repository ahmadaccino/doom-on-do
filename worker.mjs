import { DurableObject } from "cloudflare:workers";
import wasm from "./doom.wasm";
import { Engine } from "./engine.mjs";
import { html } from "./player.mjs";
const headers={"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer"};
export class DoomGame extends DurableObject {
  last=0;
  busy=false;
  seq=0;
  async fetch(req) {
    const held=req.headers.get("x-held")||"";
    if(!/^[udlrasfoyme]{0,11}$/.test(held)) return new Response("Bad controls",{status:400,headers});
    const now=Date.now();
    if(this.busy||now-this.last<63) return new Response(null,{status:429,headers});
    this.busy=true;
    try {
      if(!this.engine || now-this.last>600_000) {
        this.engine=await Engine.create(wasm);
        this.ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS boots(ts INTEGER NOT NULL)");
        this.ctx.storage.sql.exec("DELETE FROM boots");
        this.ctx.storage.sql.exec("INSERT INTO boots VALUES(?)",now);
        this.boot=now;
      }
      const raw=this.engine.advance(new Set(held),now-this.last);
      this.last=Date.now();
      const compressed=new Response(raw).body.pipeThrough(new CompressionStream("gzip"));
      return new Response(compressed,{headers:{...headers,"content-type":"application/octet-stream",
        "x-doom-runtime":"cloudflare-durable-object","x-doom-frame":String(++this.seq),
        "x-doom-boot":String(this.boot)}});
    } catch(err) {
      this.engine=null;
      console.error("Engine failure",err);
      return new Response("Engine failed to start or render",{status:500,headers});
    } finally { this.busy=false; }
  }
}
export default {
  fetch(req,env) {
    const path=new URL(req.url).pathname;
    if(path==="/" && req.method==="GET") return new Response(html,{headers:{...headers,
      "content-type":"text/html; charset=utf-8","x-robots-tag":"noindex, nofollow",
      "content-security-policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; font-src data:; frame-ancestors 'none'; base-uri 'none'"}});
    if(path==="/frame"&&req.method==="POST") {
      if(!env.PLAY_KEY||req.headers.get("authorization")!=="Bearer "+env.PLAY_KEY) return new Response("Access link required",{status:401,headers});
      if(+(req.headers.get("content-length")||0)>0) return new Response("Unexpected request body",{status:400,headers});
      return env.GAME.getByName("private-arcade").fetch(new Request("https://game.internal/frame",{headers:{"x-held":req.headers.get("x-held")||""}}));
    }
    return new Response("Not found",{status:404,headers});
  }
};
