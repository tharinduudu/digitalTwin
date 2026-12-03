import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
import {cadResponseBytes,fetchCadBytes} from '../public/cad-bytes.js';
import {cadAssets} from '../scripts/compress-cad.mjs';

test('compressed CAD restores every original byte, including nodes, materials and mounting coordinates',async()=>{
 for(const name of cadAssets){
  const original=await readFile(new URL(`../public/assets/${name}.glb`,import.meta.url));
  const zipped=await readFile(new URL(`../public/assets/${name}.glb.gz`,import.meta.url));
  assert.deepEqual(gunzipSync(zipped),original,name);
  assert.deepEqual(Buffer.from(await cadResponseBytes(new Response(zipped))),original,name);
  assert.ok(zipped.length<original.length*.5,name);
 }
});

test('CAD supports both raw gzip and automatic HTTP decompression',async()=>{
 const glb=Buffer.from([0x67,0x6c,0x54,0x46,2,0,0,0,12,0,0,0]);
 assert.deepEqual(Buffer.from(await cadResponseBytes(new Response(glb))),glb);
 assert.deepEqual(Buffer.from(await cadResponseBytes(new Response(gzipSync(glb)))),glb);
 await assert.rejects(cadResponseBytes(new Response('Not found',{status:404})),/404/);
});

test('missing or corrupt compressed assets fall back to the original GLB',async()=>{
 const originalFetch=globalThis.fetch;
 const glb=Buffer.from([0x67,0x6c,0x54,0x46,2,0,0,0,12,0,0,0]);
 try{
  for(const failure of [()=>new Response('missing',{status:404}),()=>new Response('corrupt')]){
   const requests=[];
   globalThis.fetch=async url=>{requests.push(String(url));return String(url).endsWith('.gz')?failure():new Response(glb);};
   assert.deepEqual(Buffer.from(await fetchCadBytes('https://example.test/twin/assets/board.glb')),glb);
   assert.deepEqual(requests,['https://example.test/twin/assets/board.glb.gz','https://example.test/twin/assets/board.glb']);
  }
 }finally{globalThis.fetch=originalFetch;}
});
