import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
const url='https://github.com/jacobenget/doom.wasm/releases/download/v0.1.0/doom-v0.1.0.wasm';
const expected='8edfe49a7583fd975199969302d8e9adcf8e714d0af72bf3e672f991fd810faa';
const target=new URL('../doom.wasm',import.meta.url);
const verify=bytes=>createHash('sha256').update(bytes).digest('hex')===expected;
const present=await readFile(target).catch(e=>{if(e.code!=='ENOENT')throw e;return null;});
if(present&&!verify(present))throw Error('Existing doom.wasm has the wrong SHA-256. Remove it before fetching again.');
if(!present){
  const r=await fetch(url,{signal:AbortSignal.timeout(60_000)});
  if(!r.ok)throw Error('Engine download failed: '+r.status);
  const bytes=Buffer.from(await r.arrayBuffer());
  if(!verify(bytes))throw Error('Downloaded engine failed SHA-256 verification');
  await writeFile(target,bytes,{flag:'wx'});
}
console.log('doom.wasm verified');
