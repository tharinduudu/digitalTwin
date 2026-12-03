import * as THREE from './vendor/three.module.js';
import {binaryResponseBytes} from './cad-bytes.js';

// This is the exact, already-batched result of loadBoardSource. Positions and
// normals retain their Float32 bits; the index removes only identical vertices.
function decodeWords(bytes,offset,count,indices=false){
 const source=new Uint8Array(bytes,offset,count*4),words=new Uint32Array(count),previous=[0,0,0];
 for(let i=0;i<count;i++){
  const value=(source[i]|source[count+i]<<8|source[2*count+i]<<16|source[3*count+i]<<24)>>>0;
  const slot=indices?0:i%3;
  words[i]=indices?(previous[slot]+((value>>>1)^-(value&1)))>>>0:(value^previous[slot])>>>0;
  previous[slot]=words[i];
 }
 return indices?words:new Float32Array(words.buffer);
}
export function decodePreparedBoard(bytes, position, indicatorNames, headerName) {
 const view=new DataView(bytes);
 if(view.getUint32(0,true)!==0x31445242)throw new Error('Unsupported prepared CAD');
 const jsonLength=view.getUint32(4,true);
 const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,8,jsonLength)));
 if(meta.version!==2||meta.headerName!==headerName)throw new Error('Prepared CAD metadata mismatch');
 let offset=8+Math.ceil(jsonLength/4)*4;
 const group=new THREE.Group(),loader=new THREE.MaterialLoader();
 for(const part of meta.meshes){
  const geometry=new THREE.BufferGeometry();
  for(const name of ['position','normal']){
   const count=part.counts[name];
   geometry.setAttribute(name,new THREE.BufferAttribute(decodeWords(bytes,offset,count),3));
   offset+=count*4;
  }
  geometry.setIndex(new THREE.BufferAttribute(decodeWords(bytes,offset,part.counts.index,true),1));
  offset+=part.counts.index*4;
  const material=loader.parse(part.material);
  for(const [name,color]of Object.entries(part.colors))material[name].fromArray(color);
  group.add(new THREE.Mesh(geometry,material));
 }
 if(offset!==bytes.byteLength)throw new Error('Incomplete prepared CAD');
 const shift=new THREE.Vector3(...position);
 group.position.fromArray(meta.position).add(shift);
 group.quaternion.fromArray(meta.quaternion);
 group.scale.fromArray(meta.scale);
 group.updateMatrixWorld(true);
 const world=p=>p?new THREE.Vector3(...p).applyMatrix4(group.matrixWorld):null;
 return {body:group,indicators:indicatorNames.map(name=>{
   if(!meta.indicators[name])throw new Error('Prepared indicator missing');
   return new THREE.Vector3(...meta.indicators[name]);
  }),ports:meta.ports.map(world),mounts:meta.mounts.map(world),
  converter:meta.converter,header:world(meta.header)};
}
export async function loadPreparedBoard(url,position,indicatorNames,headerName){
 const bytes=await binaryResponseBytes(await fetch(url));
 return decodePreparedBoard(bytes,position,indicatorNames,headerName);
}
