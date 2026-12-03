"""Adapt the MIT-licensed XMT.Software assembly guides for the digital twin."""
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
style='''<style>
:root{--bg:#edf0e9;--fg:#263c30;--muted:#637064;--band:rgba(249,250,246,.96);--line:#cbd4c6;--btn:#315e48;--btn-fg:#fff;--check:#8b5c24;--hold:#8b5c24;color-scheme:light;--font:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
#stepBox,#home{display:none!important}#bottom .nav{display:flex;gap:6px}#bottom button{font-size:11px;padding:10px}#bottom{flex-wrap:wrap}#bottom{max-width:calc(100% - 24px);background:var(--band);border-color:var(--line)}
body.phone #bottom{display:flex!important;max-width:calc(100% - 20px)}body.phone #bottom .txt{display:none}body.phone #bottom .ico{display:block;width:18px;height:18px}body.phone #bottom .mid{display:flex;gap:6px}body.phone #bottom .mid button{width:40px;height:44px;padding:6px}#bottom button{min-height:44px;font-size:14px}
#bottom button{color:var(--fg)}#bottom #next{color:#fff}#next{background:var(--btn);color:white}#back.onward,#next.onward{background:#315e48!important;color:#fff!important;border-color:#315e48!important}button:focus-visible{outline-color:#315e48}
</style>'''
bridge='''
const dockNav=document.querySelector('#stepBox .nav');if(dockNav)document.getElementById('bottom').append(dockNav);
function guidePlain(text){ const el=document.createElement('div');el.innerHTML=text||'';return el.textContent; }
function publishGuide(){ parent.postMessage({channel:'glowcost-guide',chapter:GUIDE_CHAPTER,index:cur,
 steps:STEPS.map(st=>({title:guidePlain(st.s),phase:st.ph})),title:guidePlain(STEPS[cur].s),
 note:guidePlain(STEPS[cur].n),parts:STEPS[cur].parts||{},busy},location.origin); }
window.addEventListener('message',event=>{if(event.source!==parent||event.origin!==location.origin||event.data?.channel!=='glowcost-guide-control')return;
 if(event.data.action==='step'&&Number.isInteger(event.data.index))goto(Math.max(0,Math.min(STEPS.length-1,event.data.index)),true);
});
'''
prefetch='''
const {fetchCadBytes}=await import('../cad-bytes.js');
const newBoxBytes=await fetchCadBytes(new URL('../assets/readout-box-v2.glb',location.href));
const header=new DataView(newBoxBytes),jsonLength=header.getUint32(12,true);
const newBoxJSON=JSON.parse(new TextDecoder().decode(new Uint8Array(newBoxBytes,20,jsonLength)));
const newBoxOffset=28+jsonLength;
const newPlastic=new THREE.MeshStandardMaterial({color:0x8e9396,roughness:.8,metalness:0,flatShading:true});
function newCaseMesh(name){
 const node=newBoxJSON.nodes.find(n=>n.name===name),primitive=newBoxJSON.meshes[node.mesh].primitives[0];
 const a=newBoxJSON.accessors[primitive.attributes.POSITION],v=newBoxJSON.bufferViews[a.bufferView];
 const ix=newBoxJSON.accessors[primitive.indices],iv=newBoxJSON.bufferViews[ix.bufferView];
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(newBoxBytes,newBoxOffset+v.byteOffset,a.count*3).slice(),3));
 g.setIndex(new THREE.BufferAttribute(new Uint32Array(newBoxBytes,newBoxOffset+iv.byteOffset,ix.count).slice(),1));g.scale(.1,.1,.1);g.computeVertexNormals();
 return new THREE.Mesh(g,newPlastic);
}
function newBoxBase(){const group=new THREE.Group(),base=newCaseMesh('box');base.geometry.rotateY(Math.PI).rotateZ(-Math.PI/2);base.position.set(0,.62,1.4695);group.add(base);return group;}
function newBoxCover(){const group=new THREE.Group(),cover=newCaseMesh('lid');cover.geometry.rotateZ(Math.PI/2);cover.position.x=-3.65;group.add(cover);
 const pivot=new THREE.Group(),latch=newCaseMesh('latch');latch.geometry.rotateZ(-Math.PI/2);latch.position.set(.849942,0,.01);pivot.add(latch);pivot.position.set(-7.21541,-3.3618713,-.07978065);pivot.rotation.y=Math.PI/2;group.add(pivot);group.userData.latch=pivot;return group;}
'''
for chapter in ['frame','detector']:
 s=(root/'scripts/reference-assembly'/f'{chapter}.html').read_text()
 s=re.sub(r'<link rel="stylesheet" href="https://fonts.googleapis.com/[^>]+>','',s)
 s=s.replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js','./three-r128.min.js')
 s=s.replace('</style>','</style>'+style,1)
 s=s.replace('Math.min(devicePixelRatio||1, 3)', 'Math.min(devicePixelRatio||1, 1.5)')
 s=s.replace('function frame(now){', 'let adaptedLastFrame=0;\nfunction frame(now){ if(document.hidden || now-adaptedLastFrame<1000/30){requestAnimationFrame(frame);return;}adaptedLastFrame=now;')
 s=s.replace('new THREE.Color(0x1f7fd2)','new THREE.Color(0xedf0e9)').replace('new THREE.Color(0xf2c230)','new THREE.Color(0xedf0e9)')
 s=s.replace('<script>\n(() => {','<script>')
 s=s.replace('})();\n</script>','</script>')
 s=s.replace('<script>','<script>\n(async()=>{\nconst GUIDE_CHAPTER='+repr(chapter)+';\n'+(prefetch if chapter=='detector' else '')+bridge,1)
 # The adapter moves the navigation into the bottom dock. The original phone
 # layout must find it there too, rather than in the now-empty step panel.
 s=s.replace("navEl=document.querySelector('#stepBox .nav')", "navEl=document.querySelector('#bottom .nav')")
 # The hidden original instruction panel has a zero-height rectangle. Reserve
 # space for the visible dock instead when fitting the phone camera.
 s=s.replace('yMin2=1-(pr.top-10)/H*2', 'yMin2=1-(bb.top-10)/H*2')
 # Notify the host on selection and after animation completion.
 s=s.replace('function setStepUI(k){','function setStepUI(k){ queueMicrotask(publishGuide);')
 s=s.replace('busy=false; setButtons();','busy=false; setButtons(); publishGuide();')
 s=s.replace("const NEXT_GUIDE={href:'detector.html'", "const NEXT_GUIDE={href:'detector.html'")
 # Two nuts in the lower groove of the middle box rail. No bottom-rail box nut.
 s=s.replace("tnutMesh(G.nutZr),'nut'); home(`r5c${k}`,'loaded',r,[-6.5+13*k,0,NUT_D])", "tnutMesh(G.nutYn),'nut'); home(`r5c${k}`,'loaded',r,[-3.6+7.2*k,-NUT_D,0])")
 s=s.replace("reg('r8c0', tnutMesh(G.nutZr),'nut')", "reg('r8c0', new THREE.Object3D(),'anchor')")
 s=s.replace("['r5c0','r5c1','r8c0'].map", "['r5c0','r5c1'].map").replace("label:k===0?'T-nut ×3'", "label:k===0?'T-nut ×2'")
 s=s.replace('BOX TAB','LOWER GROOVE')
 if chapter=='detector':
  s=s.replace("decodeModel(DMODELS.caseBase, ()=>DM.box)", 'newBoxBase()').replace("decodeModel(DMODELS.caseLid, ()=>DM.box)", 'newBoxCover()')
  s=s.replace("home('boxLid','open',base,[0,5.19,1.62]); home('boxLid','closed',base,[0,5.19,1.62],qAA(X,Math.PI));", "home('boxLid','open',base,[3.65,.62,4.5495],qAA(Y,1.66)); home('boxLid','closed',base,[3.65,.62,4.5495]);")
  s=s.replace('const PI_T=new THREE.Vector3(-3.1, 4.05, 0.3255+0.01)', 'const PI_T=new THREE.Vector3(-2.6018276, 4.4176224, .5755034)')
  s=s.replace('const SMA_Y=[3.004,1.504,0.044,-1.316]', 'const SMA_Y=[3.3716224,1.8716224,.4116224,-.9483776]')
  s=s.replace("[[6.69,4.14],[-6.33,4.11],[0,-8.73]].forEach", "[[-3.6,1.77],[3.6,1.77]].forEach")
  s=s.replace("home('bs'+k,'loaded',base,[x,y,0.64],qAA(X,-Math.PI/2))", "home('bs'+k,'loaded',base,[x,y,-1.0095],qAA(X,Math.PI))")
  s=s.replace("r5c0:'bs1', r5c1:'bs0', r8c0:'bs2'", "r5c0:'bs1', r5c1:'bs0'")
  a=s.index('async function swingLid(to, i)');b=s.index('\n',s.index("place('boxLid',to); }",a))+1
  s=s[:a]+'''async function swingLid(to,i){const lid=parts.boxLid,latch=lid.userData.latch;
 const closed=to==='closed',from=closed?1.9:0,end=closed?0:1.9;
 const apply=a=>{lid.quaternion.copy(qAA(Y,Math.max(0,a-.24)));latch.rotation.y=Math.PI/2+Math.min(1,a/.24)*.9;};
 if(i){place('boxLid',to);apply(end);return;}await tween(1500,t=>apply(from+(end-from)*t));place('boxLid',to);apply(end);}
'''+s[b:]
  s=s.replace("await par(slideNutTo('r5c0',-6.51,{instant:i}), slideNutTo('r5c1',6.51,{instant:i,delay:200}), slideNutTo('r8c0',0.18,{instant:i,delay:400}));", "await par(slideNutTo('r5c0',-3.6,{instant:i}), slideNutTo('r5c1',3.6,{instant:i,delay:200}));")
  s=s.replace("const ids=['bs0','bs1','bs2']", "const ids=['bs0','bs1']").replace('k<3;k++) await driveScrew(parts[ids[k]]','k<2;k++) await driveScrew(parts[ids[k]]').replace('last:k===2','last:k===1')
  s=s.replace("s:'Slide the three box T-nuts into place: two on the box rail, <b>13 cm</b> apart, and one in the middle of the box tab rail.'", "s:'Position two T-nuts in the lower groove of the middle rail, aligned to the bottom flaps.'")
  s=s.replace("s:'Close the lid of the box.'", "s:'Close the grey lid and fold the latch against the side of the box.'")
 # Update mounting instructions in both chapters, including inherited frame steps.
 s=s.replace('Choose two rails to be the box rails. Slide two T-nuts, <b>13 cm</b> apart, into a side groove of the first, and one T-nut into the middle of a side groove of the second.', 'Choose the middle box rail. End-load two extra T-nuts in its lower groove for the two bottom-flap screws.')
 s=s.replace('Any two rails will do. Roll both a quarter turn away from you first. Afterwards, stick the BOX RAIL note on the first and the LOWER GROOVE note on the second.', 'These two nuts share the lower groove. No enclosure nuts go in the front groove or the bottom rail. Mark the middle rail BOX RAIL.')
 s=s.replace('parts:{nut:3,note:2}', 'parts:{nut:2,note:1}')
 s=s.replace('Roll both box rails back a quarter turn, toward you.', 'Keep the box rail’s two extra T-nuts in the lower groove.')
 s=s.replace('Their three main T-nuts face down again, like those of the other rails, and the box T-nuts face you.', 'Keep the frame-joint and acrylic nuts as shown. The two additional nuts are reserved for the readout’s bottom flaps.')
 s=s.replace('The two box rails also have T-nuts on a third side.', 'The middle box rail has two extra readout nuts in its lower groove.')
 s=s.replace('Box rail: three T-nuts facing down, one facing up, and two on the side.', 'Box rail: two extra readout nuts in the lower groove; no front-groove readout nuts.')
 s=s.replace('Box tab rail: three T-nuts facing down, one facing up, and one on the side.', 'Bottom rail: frame and acrylic nuts only; no readout tab nut.')
 s=s.replace('Slide the box tab rail in on the same side, until its far edge is <b>26 cm</b> from the head end.', 'Slide the bottom rail in on the same side, until its far edge is <b>26 cm</b> from the head end.')
 s=s.replace('Its note and its box T-nut face down, like those of the box rail, and its tabs point away from you.', 'This rail has no readout fixing. Keep its frame brackets oriented as shown.')
 s=s.replace('The three mounting holes of the readout box land on these T-nuts.', 'The two bottom-flap screw holes align with these lower-groove T-nuts.')
 s=s.replace('Place the readout box on the two box rails with its lid open, so that its three holes sit over the T-nuts.', 'Seat the two upper tabs in the middle rail’s top groove, with the grey lid open.')
 s=s.replace('The single tab goes on the box tab rail, which is the rail nearer to you.', 'The bottom flaps meet the two T-nuts in the lower groove. Keep the circuit opening accessible.')
 s=s.replace('Fix the box with three screws, each with a washer.', 'Fasten the two bottom flaps upwards into the two lower-groove T-nuts.')
 s=s.replace('Fix the readout box with three screws.', 'Fix the two bottom flaps upwards into the two lower-groove T-nuts.')
 s=s.replace("rep:'×3', cam:[[{local:[0,11,-12.2],r:12}],'high',1.0], parts:{sscrew:3}", "rep:'×2', cam:[[{local:[0,11,-12.2],r:12}],'high',1.0], parts:{sscrew:2}")
 s=s.replace('T-nuts 74', 'T-nuts 74')
 # Correct obsolete mounting prose without changing unrelated parts counts.
 s=s.replace('The three mounting screws', 'The two bottom-flap screws').replace('three box T-nuts','two box T-nuts')
 s=s.replace("box:()=>decodeModel(DMODELS.caseBase,()=>DM.box)","box:()=>newBoxBase()") if chapter=='detector' else s
 # Only the main inline script has this final tag.
 pos=s.rfind('</script>');s=s[:pos]+"\n})().catch(error=>{console.error(error);parent.postMessage({channel:'glowcost-guide-error',message:'The assembly model could not load.'},location.origin);});\n"+s[pos:]
 (root/'public/assembly-guide'/f'{chapter}.html').write_text(s)
print('Adapted frame and detector guides')
