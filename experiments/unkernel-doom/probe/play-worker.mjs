import {DurableObject} from "cloudflare:workers";
import kernel from "./kernel.wasm";
import jspi from "./jspi.wasm";
import elfData from "./doom.elf";
import wadData from "./doom.wad";
import {probe} from "./logic.mjs";
import {gameProof,startGame} from "./game.mjs";
import {html as baseline} from "./player.mjs";
import {client} from "./stream-player.mjs";
// Keep game state announced for screen readers, without a visible badge.
const statusRegion='<span id="status" role="status" style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0">Ready</span>';
const html=baseline
  .replace(/DOOM on the edge/g,"DOOM on Linux at the edge")
  .replace("Cloudflare Durable Object","Unkernel Linux · Cloudflare Durable Object")
  .replace(/(<header class="masthead"><div>[\s\S]*?<\/div>)[\s\S]*?<\/header>/,
    (_,title)=>title+statusRegion+"</header>")
  .replace(/<footer class="credits">[\s\S]*?<\/footer>/,
    '<footer class="credits"><a href="https://github.com/ahmadaccino/doom-on-do">Source</a></footer>')
  .replace('</nav><div class="keys"', '</nav><p style="margin-top:10px">WASD to move and strafe. Click the game to fire.</p><div class="keys"')
  .replace(/<script>[\s\S]*?<\/script>/,()=>"<script>"+client+"</script>");
const keys={u:103,d:108,l:105,r:106,a:30,s:32,f:29,o:57,y:42,m:1,e:28};
const acceptInput=(session,value)=>{
 const next=new Set(value);
 for(const k of next)if(!session.next.has(k))session.pressed.add(k);
 session.next=next;
};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const headers={"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer"};
const elf=()=>new Uint8Array(elfData),wad=()=>new Uint8Array(wadData);
export class LinuxProof extends DurableObject {
 async fetch(req){
  const p=new URL(req.url).pathname;
  try{
   if(p==="/input"){if(!this.session)return new Response(null,{status:409});const x=req.headers.get("x-held")||"";if(!/^[udlrasfoyme]{0,11}$/.test(x))return new Response(null,{status:400});acceptInput(this.session,x);return new Response(null,{status:204,headers});}
   if(this.session)return new Response("Another guest is running",{status:409,headers});
   if(p==="/proof")return Response.json(await probe(kernel,jspi),{headers});
   if(p==="/game-proof"){const {frame,...meta}=await gameProof(kernel,elf(),wad());return Response.json(meta,{headers});}
   if(p==="/socket"){
    if(req.headers.get("upgrade")?.toLowerCase()!=="websocket")return new Response(null,{status:426});
    const pair=new WebSocketPair(), client=pair[0], server=pair[1];
    server.accept();
    const session={next:new Set(),held:new Set(),pressed:new Set(),cancelled:false};this.session=session;
    server.addEventListener("message",e=>{if(typeof e.data==="string"&&/^[udlrasfoyme]{0,11}$/.test(e.data))acceptInput(session,e.data);});
    server.addEventListener("close",()=>{session.cancelled=true;});
    server.addEventListener("error",()=>{session.cancelled=true;});
    const socketWriter={write:async packet=>{if(server.readyState!==1)throw Error("Socket closed");server.send(packet);},close:async()=>{if(server.readyState===1)server.close(1000,"Guest session ended");},abort:async()=>{if(server.readyState===1)server.close(1011,"Guest could not continue");}};
    this.ctx.waitUntil(this.stream(session,socketWriter));
    return new Response(null,{status:101,webSocket:client,headers:{"Sec-WebSocket-Protocol":"doom-v1"}});
   }
   if(p!=="/play")return new Response(null,{status:404,headers});
   const session={next:new Set(),held:new Set(),pressed:new Set(),cancelled:false};this.session=session;
   const {readable,writable}=new TransformStream();const w=writable.getWriter();
   this.ctx.waitUntil(this.stream(session,w));
   return new Response(readable,{headers:{...headers,"content-type":"application/octet-stream","x-doom-runtime":"arm64-linux-unkernel","x-content-type-options":"nosniff"}});
  }catch(e){return Response.json({error:String(e),stack:e.stack?.slice(0,1200)},{status:500,headers});}
 }
 async stream(s,w){
   let vm,pulse;
   try{
     // Keep the original streaming request's I/O context alive for the VM's timers.
     ({vm,pulse}=await startGame(kernel,elf(),wad()));
     const until=Date.now()+180_000;let seq=0;
     while(Date.now()<until&&!s.cancelled){
       const desired=new Set([...s.next,...s.pressed]);
       s.pressed.clear();
       for(const k of s.held)if(!desired.has(k))vm.evdev.key(keys[k],false);
       for(const k of desired)if(!s.held.has(k))vm.evdev.key(keys[k],true);
       s.held=desired;
       await pulse(75);
       const f=vm.frame();
       if(f?.width===320&&f?.height===200){
         const rgb=new Uint8Array(192000);for(let i=0,j=0;i<rgb.length;i+=3,j+=4){rgb[i]=f.data[j];rgb[i+1]=f.data[j+1];rgb[i+2]=f.data[j+2];}
         const gzip=new Uint8Array(await new Response(new Response(rgb).body.pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
         const packet=new Uint8Array(gzip.length+4);new DataView(packet.buffer).setUint32(0,gzip.length);packet.set(gzip,4);
         await w.write(packet);seq++;
       }
       await sleep(75);
     }
     await w.close();
   }catch(e){console.log("guest stream stopped",String(e));await w.abort(e).catch(()=>{});}
   finally{vm?.stop();if(this.session===s)this.session=null;}
 }
}
export default {fetch(req,env){
 const u=new URL(req.url);
 if(u.pathname==="/"&&req.method==="GET")return new Response(html,{headers:{...headers,"content-type":"text/html; charset=utf-8","x-robots-tag":"noindex, nofollow","content-security-policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' "+(u.protocol==="https:"?"wss:":"ws:")+"//"+u.host+"; img-src data:; font-src data:; frame-ancestors 'none'; base-uri 'none'"}});
 const proto=req.headers.get("sec-websocket-protocol")?.split(/,\s*/)||[];
 const authorized=env.PROOF_KEY&&(req.headers.get("authorization")==="Bearer "+env.PROOF_KEY||(u.pathname==="/socket"&&proto.includes("doom-v1")&&proto.includes("auth."+env.PROOF_KEY)));
 if(!authorized)return new Response("Private play link required",{status:401,headers});
 if(!["/proof","/game-proof","/play","/input","/socket"].includes(u.pathname))return new Response(null,{status:404,headers});
 return env.PROOF.getByName("proof").fetch(new Request("https://internal.invalid"+u.pathname,{headers:{"x-held":req.headers.get("x-held")||"","upgrade":req.headers.get("upgrade")||""}}));
}};
