import {createKernel} from "unkernel/web";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function startGame(kernel,elf,wad){
 let logs=""; const vm=await createKernel({kernel,worker:false,cpus:1,jit:false,memoryMiB:64,memoryFallbackMiB:[],display:{width:320,height:200},mounts:{"/mnt/proof":{"doom":elf,"doom1.wad":wad}}});
 try {
 const facts=await vm.exec("/bin/sh",["-c","set -e; uname -smr; cp /mnt/proof/doom /tmp/doom; chmod 755 /tmp/doom; cp /mnt/proof/doom1.wad /tmp/doom1.wad"]);
 if(facts.exitCode!==0) throw Error(JSON.stringify(facts));
 const proc=await vm.spawn("/tmp/doom",["-iwad","/tmp/doom1.wad","-warp","1","1","-skill","2","-nosound"],{pty:false});
 const pace=proc.stdin.getWriter();
 const pulse=(ms)=>pace.write(Uint8Array.of(ms));
 const sink=()=>new WritableStream({write(b){logs=(logs+new TextDecoder().decode(b)).slice(-3500);}});
 proc.stdout.pipeTo(sink()).catch(()=>{});
 proc.stderr.pipeTo(sink()).catch(()=>{});
 for(let i=0;i<500;i++){const frame=vm.frame();if(vm.evdev.keyboardOpen&&frame?.data?.some((v,i)=>i%4!==3&&v!==0))return {vm,facts,pulse,logs:()=>logs};await pulse(20);await sleep(20);}
 throw Error("No nonblank framebuffer: "+logs+" stats "+JSON.stringify(vm.stats())+" frame "+JSON.stringify({size:vm.frame()?.data.length,mode:vm.frame()?.width,key:vm.evdev.keyboardOpen,now:performance.now()}));
 } catch(e){vm.stop();throw e;}
}
export async function gameProof(kernel,elf,wad){
 const {vm,facts,pulse,logs}=await startGame(kernel,elf,wad);
 try {
 const snapshot=()=>{const frame=vm.frame();if(!frame)throw Error("No frame");return new Uint8Array(frame.data);};
 const hash=async f=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",f))).map(b=>b.toString(16).padStart(2,"0")).join("");
 const a=snapshot();
 vm.evdev.key(103,true);for(let i=0;i<6;i++){await pulse(55);await sleep(55);}vm.evdev.key(103,false);await pulse(60);await sleep(80);
 vm.evdev.key(106,true);for(let i=0;i<5;i++){await pulse(55);await sleep(55);}vm.evdev.key(106,false);await pulse(65);await sleep(65);
 const b=snapshot();
 const hashes=[await hash(a),await hash(b)];if(hashes[0]===hashes[1])throw Error("Frame did not change after input");
 return {facts,logs:logs(),hashes,frame:b};
 } finally {vm.stop();}
}
