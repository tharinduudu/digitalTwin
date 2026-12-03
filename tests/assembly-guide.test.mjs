import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
const publicRoot=new URL('../public/',import.meta.url);

test('adapted workbenches compile and use bundled assets on static hosting',async()=>{
 for(const chapter of ['frame','detector']){
  const html=await readFile(new URL(`assembly-guide/${chapter}.html`,publicRoot),'utf8');
  for(const [,script]of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) assert.doesNotThrow(()=>new Function(script));
  for(const [,src]of html.matchAll(/<script[^>]+src="([^"]+)"/g)){
   assert.ok(!/^https?:/.test(src));
   assert.ok((await stat(new URL(src,new URL(`assembly-guide/${chapter}.html`,publicRoot)))).isFile());
  }
  assert.doesNotMatch(html,/Slide the three box T-nuts|Fix the box with three screws|two T-nuts, <b>13 cm/);
 }
 const license=await readFile(new URL('assembly-guide/LICENSE',publicRoot),'utf8');
 assert.match(license,/Copyright \(c\) 2026 XMT.Software/);
});

test('detector chapter replaces the old enclosure geometry and uses two lower-slot fixings',async()=>{
 const html=await readFile(new URL('assembly-guide/detector.html',publicRoot),'utf8');
 assert.match(html,/reg\('boxBase', newBoxBase\(\)/);
 assert.match(html,/reg\('boxLid', newBoxCover\(\)/);
 assert.match(html,/newCaseMesh\('latch'\)/);
 assert.match(html,/const ids=\['bs0','bs1'\]/);
 assert.doesNotMatch(html,/reg\('boxBase', decodeModel/);
 assert.match(html,/r5c0:'bs1', r5c1:'bs0'/);
 assert.doesNotMatch(html,/r8c0:'bs2'/);
});

test('adapted phone layout fits around the visible dock instead of the hidden instruction panel',async()=>{
 for(const chapter of ['frame','detector']){
  const html=await readFile(new URL(`assembly-guide/${chapter}.html`,publicRoot),'utf8');
  assert.match(html,/navEl=document.querySelector\('#bottom \.nav'\)/);
  assert.match(html,/yMin2=1-\(bb.top-10\)\/H\*2/);
  assert.doesNotMatch(html,/yMin2=1-\(pr.top-10\)\/H\*2/);
 }
});
