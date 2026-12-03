import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {useLocalCad} from './local-cad-runtime.mjs';
import {loadBoardSource,loadBoard} from '../public/hardware.js';
import {boardMaterialKey} from '../public/hardware-adjustments.js';
const restore=useLocalCad();
try{
 for(const [name,leds,header]of [['readout-assembly',['D2','D3','D4'],'J2'],['raspberry-pi',[],'OBJ3742']]){
  const url='./assets/'+name+'.glb',position=[2.2,-5.1,13.15];
  const t0=performance.now(),original=await loadBoardSource(url,position,leds,header),t1=performance.now();
  const prepared=await loadBoard(url,position,leds,header),t2=performance.now();
  const packed=gunzipSync(await readFile(new URL('../public/assets/'+name+'.glb.render.bin.gz',import.meta.url)));
  const meta=JSON.parse(packed.subarray(8,8+packed.readUInt32LE(4)).toString());
  const source=await readFile(new URL('../public/assets/'+name+'.glb',import.meta.url));
  assert.equal(meta.sourceSha256,createHash('sha256').update(source).digest('hex'),'source provenance');
  assert.equal(original.body.children.length,prepared.body.children.length,'material batches');
  for(const [i,mesh]of original.body.children.entries()){
   const next=prepared.body.children[i],index=next.geometry.index.array;
   assert.ok(index,'the prepared mesh must actually use the cache, not the source fallback');
   assert.equal(mesh.geometry.attributes.position.count,index.length,'triangle count');
   assert.equal(boardMaterialKey(mesh.material),boardMaterialKey(next.material),'surface appearance');
   for(const field of ['color','emissive','specularColor','attenuationColor'])if(mesh.material[field])assert.deepEqual(mesh.material[field].toArray(),next.material[field].toArray(),field);
   for(const key of ['position','normal']){
    const a=mesh.geometry.attributes[key].array,b=next.geometry.attributes[key].array;
    const bitsA=new Uint32Array(a.buffer,a.byteOffset,a.length),bitsB=new Uint32Array(b.buffer,b.byteOffset,b.length);
    for(let v=0;v<index.length;v++)for(let c=0;c<3;c++){
     if(bitsA[v*3+c]!==bitsB[index[v]*3+c])throw new Error(`${name} ${key} batch ${i} vertex ${v}: changed Float32 bits`);
    }
   }
  }
  for(const key of ['position','quaternion','scale'])assert.deepEqual(original.body[key].toArray(),prepared.body[key].toArray(),key);
  for(const key of ['indicators','ports','mounts'])assert.deepEqual(original[key].map(v=>v?.toArray()||null),prepared[key].map(v=>v?.toArray()||null),key);
  assert.deepEqual(original.header.toArray(),prepared.header.toArray(),'header alignment');
  assert.deepEqual(original.converter,prepared.converter,'converter seating');
  console.log(`${name}: exact triangles, normals, materials, ports and mounts; source ${(t1-t0).toFixed(0)} ms, prepared ${(t2-t1).toFixed(0)} ms`);
 }
}finally{restore();}
