import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
export async function preparedPipelineHash(){
 const hash=createHash('sha256');
 for(const name of ['hardware.js','hardware-adjustments.js','readout-placement.js']){
  hash.update(name);hash.update(await readFile(new URL('../public/'+name,import.meta.url)));
 }
 return hash.digest('hex');
}
export async function verifyPreparedAssets(){
 const pipeline=await preparedPipelineHash();
 for(const name of ['readout-assembly','raspberry-pi']){
  const source=await readFile(new URL('../public/assets/'+name+'.glb',import.meta.url));
  const packed=gunzipSync(await readFile(new URL('../public/assets/'+name+'.glb.render.bin.gz',import.meta.url)));
  const meta=JSON.parse(packed.subarray(8,8+packed.readUInt32LE(4)).toString());
  if(meta.version!==2||meta.sourceSha256!==createHash('sha256').update(source).digest('hex')||meta.pipelineSha256!==pipeline){
   throw new Error('Prepared CAD is stale. Run node --import ./scripts/register-three.mjs scripts/prepare-board-models.mjs');
  }
 }
}
