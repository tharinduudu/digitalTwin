import {readFile,writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
export const cadAssets=['raspberry-pi','readout-assembly','readout-box-v2','sipm','tslot-nut'];
export async function compressCad(){
 const results=[];
 for(const name of cadAssets){
  const source=new URL(`../public/assets/${name}.glb`,import.meta.url);
  const original=await readFile(source),compressed=gzipSync(original,{level:9});
  await writeFile(fileURLToPath(source)+'.gz',compressed);
  results.push({name,original:original.length,compressed:compressed.length});
 }
 return results;
}
if(process.argv[1]===fileURLToPath(import.meta.url)) console.log(await compressCad());
