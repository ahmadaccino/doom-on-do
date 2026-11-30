import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Engine } from '../engine.mjs';
import { html } from '../player.mjs';
const source=await readFile(new URL('../doom.wasm',import.meta.url));
const wasm=await WebAssembly.compile(source);
const engine=await Engine.create(wasm);
const hash=b=>createHash('sha256').update(b).digest('hex');
const frames=[];
for(const keys of ['', 'e','','e','','e','','e','','u','u','r','','f','','u','u','u','']){
  const frame=engine.advance(new Set(keys),75);
  assert.equal(frame.length,320*200*3);
  frames.push(hash(frame));
}
assert.ok(new Set(frames).size>=4,'frames must change with input');
assert.match(html,/<canvas width="320" height="200"/);
assert.match(html,/Start game/);
assert.equal((html.match(/data-k=/g)||[]).length,8);
assert.doesNotMatch(html,/instantiateStreaming|\.wasm["']/);
console.log('19 real engine frames and generated player controls passed.');
