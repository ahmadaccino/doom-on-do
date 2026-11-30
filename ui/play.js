const c=document.querySelector("canvas").getContext("2d"), pixels=c.createImageData(320,200);
const status=document.querySelector("#status"), start=document.querySelector("#start");
const access=location.hash.slice(1);
const stage=document.querySelector("#stage"), error=document.querySelector("#play-error"), counter=document.querySelector("#frame-counter");
const map={ArrowUp:"u",ArrowDown:"d",ArrowLeft:"l",ArrowRight:"r",ControlLeft:"f",ControlRight:"f",Space:"o",Enter:"e",Escape:"m",ShiftLeft:"y",KeyA:"a",KeyD:"s"};
const keyboard=new Set(), touch=new Map(), taps=new Set(); let running=false;
function release(){keyboard.clear();touch.clear();taps.clear();for(const b of document.querySelectorAll(".game-key")) delete b.dataset.pressed;}
window.addEventListener("blur",release);
document.addEventListener("visibilitychange",()=>{if(document.hidden)release();});
for(const kind of ["keydown","keyup"]) window.addEventListener(kind,e=>{
  if(!running||document.hidden||!map[e.code])return;
  e.preventDefault();const k=map[e.code];
  if(kind==="keydown"){if(!e.repeat)taps.add(k);keyboard.add(k);}else keyboard.delete(k);
});
for(const b of document.querySelectorAll("nav button")){
  b.onpointerdown=e=>{if(!running)return;e.preventDefault();b.setPointerCapture(e.pointerId);b.dataset.pressed="true";touch.set(e.pointerId,b.dataset.k);taps.add(b.dataset.k);};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{touch.delete(e.pointerId);if(![...touch.values()].includes(b.dataset.k))delete b.dataset.pressed;};
}
function retry(){if(running)setTimeout(frame,75);}
async function frame(){
  if(document.hidden){setTimeout(frame,250);return;}
  try{
    const held=[...new Set([...keyboard,...touch.values(),...taps])].join("");taps.clear();
    const resp=await fetch("/frame",{method:"POST",headers:{"authorization":"Bearer "+access,"x-held":held},signal:AbortSignal.timeout(8000)});
    if(resp.status===429){retry();return;}
    if(!resp.ok)throw new Error(resp.status===401?"Open the private play link to start.":"Frame stream interrupted. Try again.");
    const raw=new Uint8Array(await new Response(resp.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    if(raw.length!==192000)throw new Error("Invalid frame received.");
    for(let r=0,p=0;r<raw.length;){pixels.data[p++]=raw[r++];pixels.data[p++]=raw[r++];pixels.data[p++]=raw[r++];pixels.data[p++]=255;}
    c.putImageData(pixels,0,0);
    if(stage.dataset.state!=="live"){stage.dataset.state="live";status.textContent="Live";start.disabled=false;start.removeAttribute("aria-busy");}
    counter.textContent="Frame "+resp.headers.get("x-doom-frame");retry();
  }catch(e){running=false;release();stage.dataset.state="ready";start.disabled=false;start.removeAttribute("aria-busy");status.textContent="Ready";error.textContent=e.message;error.hidden=false;}
}
start.onclick=()=>{if(running)return;running=true;status.textContent="Connecting…";error.hidden=true;start.disabled=true;start.setAttribute("aria-busy","true");frame();};