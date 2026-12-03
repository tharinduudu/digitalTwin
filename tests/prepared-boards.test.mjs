import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {verifyPreparedAssets} from '../scripts/verify-prepared-assets.mjs';

test('prepared CAD matches source models, geometry, materials and mounting datums', {timeout:30000}, async()=>{
 await verifyPreparedAssets();
 const {stdout}=await promisify(execFile)(process.execPath,[
  '--import',fileURLToPath(new URL('../scripts/register-three.mjs',import.meta.url)),
  fileURLToPath(new URL('../scripts/verify-prepared-boards.mjs',import.meta.url))
 ],{maxBuffer:1024*1024});
 assert.match(stdout,/readout-assembly: exact triangles, normals, materials, ports and mounts/);
 assert.match(stdout,/raspberry-pi: exact triangles, normals, materials, ports and mounts/);
});
