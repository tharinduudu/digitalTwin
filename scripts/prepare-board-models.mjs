import {readFile,writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {preparedPipelineHash} from './verify-prepared-assets.mjs';
import {useLocalCad} from './local-cad-runtime.mjs';
import {loadBoardSource} from '../public/hardware.js';
function encodeWords(array,indices=false){
 const words=new Uint32Array(array.buffer,array.byteOffset,array.length),bytes=Buffer.alloc(words.length*4);
 const previous=[0,0,0];
 for(let i=0;i<words.length;i++){
  const slot=indices?0:i%3,current=words[i];
  const delta=indices?(current-previous[slot])|0:current^previous[slot];
  const value=indices?((delta<<1)^(delta>>31))>>>0:delta>>>0;
  previous[slot]=current;
  for(let b=0;b<4;b++)bytes[b*words.length+i]=(value>>>(b*8))&255;
 }
 return bytes;
}
const restore=useLocalCad();
try{
 for(const [name,leds,header]of [['readout-assembly',['D2','D3','D4'],'J2'],['raspberry-pi',[],'OBJ3742']]){
  const board=await loadBoardSource('./assets/'+name+'.glb',[0,0,0],leds,header);
  const source=await readFile(new URL('../public/assets/'+name+'.glb',import.meta.url));
  const meta={version:2,pipelineSha256:await preparedPipelineHash(),sourceSha256:createHash('sha256').update(source).digest('hex'),headerName:header,
   position:board.body.position.toArray(),quaternion:board.body.quaternion.toArray(),scale:board.body.scale.toArray(),
   indicators:Object.fromEntries(leds.map((n,i)=>[n,board.indicators[i].toArray()])),
   ports:board.localPorts.map(p=>p?.toArray()||null),mounts:board.localMounts.map(p=>p.toArray()),
   converter:board.converter,header:board.localHeader.toArray(),meshes:[]};
  const chunks=[];let oldVertices=0,newVertices=0;
  for(const mesh of board.body.children){
   const pos=mesh.geometry.attributes.position.array,norm=mesh.geometry.attributes.normal.array;
   const pb=new Uint32Array(pos.buffer,pos.byteOffset,pos.length),nb=new Uint32Array(norm.buffer,norm.byteOffset,norm.length);
   const unique=new Map(),positions=[],normals=[],indices=new Uint32Array(pos.length/3);
   oldVertices+=indices.length;
   for(let i=0;i<pos.length;i+=3){
    const key=[pb[i],pb[i+1],pb[i+2],nb[i],nb[i+1],nb[i+2]].join(':');
    let index=unique.get(key);
    if(index===undefined){index=unique.size;unique.set(key,index);positions.push(pos[i],pos[i+1],pos[i+2]);normals.push(norm[i],norm[i+1],norm[i+2]);}
    indices[i/3]=index;
   }
   const p=new Float32Array(positions),n=new Float32Array(normals);
   newVertices+=p.length/3;
   const material=mesh.material.toJSON();delete material.metadata;delete material.uuid;
   const colors=Object.fromEntries(Object.entries(mesh.material).filter(([,v])=>v?.isColor).map(([k,v])=>[k,v.toArray()]));
   meta.meshes.push({counts:{position:p.length,normal:n.length,index:indices.length},material,colors});
   chunks.push(encodeWords(p),encodeWords(n),encodeWords(indices,true));
  }
  const json=Buffer.from(JSON.stringify(meta)),headerBytes=Buffer.alloc(8);
  headerBytes.writeUInt32LE(0x31445242,0);headerBytes.writeUInt32LE(json.length,4);
  const packed=Buffer.concat([headerBytes,json,Buffer.alloc((4-json.length%4)%4),...chunks]);
  const zipped=gzipSync(packed,{level:9});
  await writeFile(new URL('../public/assets/'+name+'.glb.render.bin.gz',import.meta.url),zipped);
  console.log(name,{bytes:zipped.length,oldVertices,newVertices,batches:meta.meshes.length});
 }
}finally{restore();}
