import {createKernel} from "unkernel/web";
import fromElf from "./hello.mjs";
export async function probe(kernel,jspi){
 const two={Suspending:typeof WebAssembly.Suspending,promising:typeof WebAssembly.promising};
 const {exports}=await WebAssembly.instantiate(jspi,{env:{dely:new WebAssembly.Suspending(async()=>{await new Promise(r=>setTimeout(r,3));return 41;})}});
 const asyncProbe=await WebAssembly.promising(exports.run)();if(asyncProbe!==42) throw Error("JSPI result "+asyncProbe);
 const started=performance.now(); let p="";
 const vm=await createKernel({kernel,worker:false,cpus:1,jit:false,memoryMiB:64,memoryFallbackMiB:[],mounts:{"/mnt/proof":{"hello":fromElf}},onOutput(b){p+=(typeof b==="string"?b:new TextDecoder().decode(b));p=p.slice(-2800);}});
 try {
 const res=await vm.exec("/bin/sh",["-c","set -e; uname -smr; cp /mnt/proof/hello /tmp/hello; chmod 755 /tmp/hello; /tmp/hello"]);
 return {asyncProbe,two,ms:performance.now()-started,res};
 }catch(e){throw Error(String(e)+" | guest: "+p);}
 finally{vm.stop();}
}
