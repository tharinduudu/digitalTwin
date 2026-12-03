import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
export function useLocalCad(){
 const previous={document:globalThis.document,fetch:globalThis.fetch};
 globalThis.document={baseURI:new URL('../public/',import.meta.url).href};
 globalThis.fetch=async url=>{
  try{return new Response(await readFile(fileURLToPath(url)));}
  catch{return new Response('Not found',{status:404});}
 };
 return ()=>{globalThis.document=previous.document;globalThis.fetch=previous.fetch;};
}
