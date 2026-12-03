import { setupTileExtraction } from './tile-extraction.js';
import { OPTICAL_WINDOW_NS } from './tile-photons.js';
import { traceMuon } from './muon-transport.js';
import { TILE_HEIGHTS } from './detector-geometry.js';
const $=id=>document.getElementById(id);
const stages=[
 ['Energy deposition','A charged particle transfers energy to electrons in the plastic. Excitation and ionization leave the material with energy to release. Only some of that deposited energy becomes light.','The moving muon is a teaching marker. Energy transfer explains the physical process; this detector does not measure the muon’s energy or the deposited energy.'],
 ['Molecular excitation','Energy can reach fluorescent molecules in an organic scintillator. They enter excited electronic states, with energy also distributed among molecular vibrations.','These are conceptual molecular energy levels, not circular electron orbits. The supplied tile’s specific fluorescent formulation is not known here.'],
 ['Relaxation and fluorescence','Some energy is lost without light, including through vibrational relaxation. A radiative transition emits a photon as the molecule returns towards a lower electronic state.','The blue points show a sample of photons spreading through the plastic and reflecting at its surfaces.'],
 ['Collection by the WLS fibre','Light spreads through the tile. Some reaches the wavelength-shifting fibre, is absorbed and re-emitted at a longer wavelength. A fraction travels along the fibre towards the sensor.','The fibre path follows the supplied groove section. Travelling dots show the idea; their number, speed and collection efficiency are not a photon-transport calculation.'],
 ['A SiPM avalanche','A photon absorbed by the silicon photomultiplier can trigger an avalanche in a biased microcell. The combined cell signals form an electrical pulse for the readout.','Arrival does not guarantee detection. Photon detection probability, dark noise and microcell response are not calculated in this illustration.'],
];
// Presentation seconds for each stage. The slider uses normalized stage progress.
const stageSeconds = [0.95, 1.2, 5.75, 1.3, 1.7];
let phase=0,playing=false,last,groove=[];
let playbackFrame;
let displayedStage = -1;
let tileView;
for(const b of document.querySelectorAll('[data-tile-view]'))b.onclick=()=>tileView?.setView(b.dataset.tileView);
const canvas=$('optical-canvas'),ctx=canvas.getContext('2d');
const buttons=stages.map((stage,i)=>{const b=document.createElement('button');b.textContent=`${i+1} ${['Energy','Excitation','Light','Fibre','Signal'][i]}`;b.setAttribute('aria-label',`Stage ${i+1}: ${stage[0]}`);b.onclick=()=>{playing=false;setPhase(i === 2 ? 2.25 : i);};document.querySelector('.stages').append(b);return b;});
function setPhase(value){
 phase=Math.min(4.999,Math.max(0,value));const i=Math.floor(phase),[title,body,detail]=stages[i];
 if (i !== displayedStage) {
  displayedStage = i;
  $('stage-label').textContent = `STAGE ${i+1} OF 5`;
  $('stage-title').textContent = title;
  document.querySelectorAll('.scroll-stage-rail span').forEach((item,index)=>{ if(index===i)item.setAttribute('aria-current','step');else item.removeAttribute('aria-current'); });
  $('stage-body').textContent = body;
  $('stage-detail').textContent = detail;
  buttons.forEach((button, index) => {
    if (index === i) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  $('drawing-title').textContent = i < 3 ? 'CONCEPTUAL MOLECULAR ENERGY DIAGRAM'
    : i === 3 ? 'TILE GROOVE → WAVELENGTH-SHIFTING FIBRE' : 'PHOTON → MICROCELL → ELECTRICAL PULSE';
  $('stage-status').textContent = `${title}. Playback uses an illustrative timescale.`;
 }
 tileView?.setStage(i,phase-i);
 $('process-time').value=phase;
 $('process-value').textContent = i === 2
  ? `3 / 5 · ${((phase - i) * OPTICAL_WINDOW_NS).toFixed(1)} ns` : `${i+1} / 5`;
 $('play-process').textContent=playing?'Pause sequence':'Play sequence';
 $('play-process').setAttribute('aria-pressed',String(playing));
 draw();
 if (playing && playbackFrame === undefined) playbackFrame = requestAnimationFrame(frame);
 if (!playing) last = undefined;
}
function resize(){const d=Math.min(devicePixelRatio,1.25);canvas.width=canvas.clientWidth*d;canvas.height=canvas.clientHeight*d;draw();}
function line(x1,y1,x2,y2,color,width=2){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
function dot(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
function text(t,x,y,color='#344b3e',size=12){ctx.fillStyle=color;ctx.font=`${size / Math.max(.72,Math.min(1,canvas.clientWidth/360))}px system-ui`;ctx.fillText(t,x,y);}
function arrow(x1,y1,x2,y2,color){line(x1,y1,x2,y2,color,2);const a=Math.atan2(y2-y1,x2-x1);line(x2,y2,x2-8*Math.cos(a-.4),y2-8*Math.sin(a-.4),color);line(x2,y2,x2-8*Math.cos(a+.4),y2-8*Math.sin(a+.4),color);}
function wave(x1,y1,x2,y2,color){ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();const dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy);if(l<.01)return;for(let i=0;i<=80;i++){const t=i/80,o=Math.sin(t*10*Math.PI)*4;const x=x1+dx*t-dy/l*o,y=y1+dy*t+dx/l*o;if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}
function draw(){
 const d=Math.min(devicePixelRatio,1.25),width=canvas.clientWidth;if(!width)return;const scale=Math.min(1,width/360),w=width/scale,h=canvas.clientHeight/scale;ctx.setTransform(d*scale,0,0,d*scale,0,0);ctx.fillStyle='#edf0e9';ctx.fillRect(0,0,w,h);
 const stage=Math.floor(phase),t=phase-stage;
 if(stage<3){
  const l=w*.2,r=w*.75,low=h*.76,high=h*.27,relax=h*.39;
  text('Energy ↑',12,30,'#5c6d5d',11);arrow(38,110,38,70,'#5f7652');
  line(l,low,r,low,'#607751',3);text('Ground state',l,low+26);
  line(l,high,r,high,'#607751',3);line(l,relax,r,relax,'#81936e',2);text('Excited states',l,high-17);
  for(let i=1;i<3;i++)line(l,high+i*10,r,high+i*10,'#aab89b',1);
  if(stage===0){const y=low-20;arrow(12,y,w*.42,y,'#995e28');dot(12+(w*.4)*t,y,5,'#ad702e');text('Muon transfers energy',l,h*.9,'#995e28',11);}
  if(stage===1){arrow(w*.43,low-8,w*.43,high+8,'#995e28');dot(w*.43,low-(low-high)*t,6,'#995e28');text('Excitation',l,h*.9,'#995e28',12);}
  if(stage===2){wave(w*.32,high,w*.32,relax,'#8b6542');text('Heat / vibrations',w*.58,45,'#8b6542',11);arrow(w*.6,relax+5,w*.6,low-6,'#3577a7');wave(w*.6,relax+30,w*.6+Math.min(w*.26,100)*t,relax+30,'#3577a7');text('Fluorescence: a photon leaves',l,h*.9,'#3577a7',11);}
 }else if(stage===3){
  const size=Math.min(w*.72,h*.6),x=(w-size)/2,y=32;ctx.fillStyle='#dce6d5';ctx.strokeStyle='#8aa07c';ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(x+size*.19,y);ctx.lineTo(x+size,y);ctx.lineTo(x+size,y+size);ctx.lineTo(x,y+size);ctx.lineTo(x,y+size*.19);ctx.closePath();ctx.fill();ctx.stroke();
  const points=groove.map(([a,b])=>[x+a/200*size,y+b/200*size]);
  ctx.strokeStyle='#4a7c48';ctx.lineWidth=3;ctx.beginPath();points.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.stroke();
  for(let i=0;i<6;i++){const a=i*Math.PI/3;wave(x+size/2,y+size/2,x+size/2+Math.cos(a)*size*.25,y+size/2+Math.sin(a)*size*.25,'#3577a7');}
  if (points.length) {
    const midpoint = (points.length - 1) / 2;
    dot(...points[Math.round(midpoint * (1 - t))], 5, '#44814b');
    dot(...points[Math.round(midpoint * (1 + t))], 5, '#44814b');
  }
  ctx.fillStyle='#805d2c';ctx.fillRect(x+size*.06,y+size*.04,15,15);text('SiPM',x,y+size+24,'#805d2c');text('Source groove · top view',x,h-20,'#637458',11);
 }else{
  const size=Math.min(w*.44,h*.36,230),x=(w-size)/2,y=Math.max(48,h*.1);
  text('Silicon photomultiplier (SiPM)',Math.max(12,x-24),30,'#556e48',12);
  const cellY = y + size * .5;
  const arrival = .23;
  const photonProgress = Math.min(1, t / arrival);
  const pulseProgress = Math.max(0, (t - arrival) / (1 - arrival));
  for (let i = 0; i < 5; i++) {
   for (let j = 0; j < 5; j++) {
    ctx.fillStyle = i === 2 && j === 2 && t >= arrival ? '#4d925d' : '#bcccb1';
    ctx.fillRect(x+i*size/5,y+j*size/5,size/5-3,size/5-3);
   }
  }
  const photonX = 12 + (x + size * .5 - 12) * photonProgress;
  if (t < arrival) {
   wave(12,cellY,photonX,cellY,'#44814b');
   dot(photonX,cellY,4,'#44814b');
  }
  text(t < arrival ? 'Photon arriving' : 'Microcell fires',12,cellY+30,'#467642',11);
  const base = h - 52, pulseLeft = w*.08, pulseWidth = w*.84;
  const pulseHeight = h*.30;
  line(pulseLeft,base,pulseLeft+pulseWidth,base,'#789169');
  ctx.strokeStyle='#a06a2b';
  ctx.lineWidth=3;
  ctx.beginPath();
  for (let i = 0; i <= 150; i++) {
   const q = pulseProgress * i / 150;
   const voltage = Math.exp(-q * 8) - Math.exp(-q * 60);
   const xx = pulseLeft + q * pulseWidth, yy = base - voltage * pulseHeight;
   if (i === 0) ctx.moveTo(xx,yy);
   else ctx.lineTo(xx,yy);
  }
  ctx.stroke();
  text('SiPM pulse shape · illustrative',20,h-22,'#5a6e4f',11);
 }
}
$('process-time').oninput=()=>{playing=false;setPhase(Number($('process-time').value));};
$('play-process').onclick=()=>{if(phase>=4.99)phase=0;playing=!playing;setPhase(phase);};
$('restart-process').onclick=()=>{playing=false;setPhase(0);};
const crossingAngle = 25;
const angleRadians = crossingAngle * Math.PI / 180;
const event = traceMuon({
 origin: [0, TILE_HEIGHTS[0] + .500001, 0],
 direction: [Math.sin(angleRadians), -Math.cos(angleRadians), 0],
 energyGeV: 4,
}, () => .5, { scatter: false, decay: false });
const crossing = event.crossings.find(hit => hit.index === 0);
$('energy-deposit').textContent = crossing ? `${crossing.depositedMeV.toFixed(3)} MeV` : '—';

fetch('./assets/fibre-path.json').then(r=>{if(!r.ok)throw Error('Groove unavailable');return r.json();}).then(data=>{groove=data.points_mm;draw();}).catch(error=>{$('stage-status').textContent=error.message;});
new ResizeObserver(resize).observe(canvas);
function frame(now) {
 playbackFrame = undefined;
 if (!playing) return;
 const elapsed = last === undefined ? 0 : (now - last) / 1000;
 if (last !== undefined && elapsed < 1 / 30) {
  playbackFrame = requestAnimationFrame(frame);
  return;
 }
 last = now;
 const nextPhase = phase + Math.min(elapsed, .1) / stageSeconds[Math.floor(phase)];
 if (nextPhase >= 4.999) playing = false;
 setPhase(nextPhase);
}
setPhase(0);

// Reserve the tallest explanation at each width. Otherwise a shorter stage
// changes the sticky panel height, which changes scroll progress and can flip
// back and forth across a stage boundary without the visitor moving.
const copyPanel = document.querySelector('.stage-copy');
let measuredCopyWidth;
function reserveExplanationHeight() {
 const width = copyPanel.getBoundingClientRect().width;
 if (!width || width === measuredCopyWidth) return;
 measuredCopyWidth = width;
 const measure = copyPanel.cloneNode(true);
 Object.assign(measure.style, {position:'absolute',visibility:'hidden',pointerEvents:'none',
   left:'-10000px',top:'0',width:width+'px',minHeight:'0',height:'auto'});
 copyPanel.parentElement.append(measure);
 let height=0;
 for (const [title,body,detail] of stages) {
  measure.querySelector('#stage-title').textContent=title;
  measure.querySelector('#stage-body').textContent=body;
  measure.querySelector('#stage-detail').textContent=detail;
  height=Math.max(height,measure.getBoundingClientRect().height);
 }
 measure.remove();
 copyPanel.style.minHeight=Math.ceil(height)+'px';
}
new ResizeObserver(reserveExplanationHeight).observe(copyPanel);
reserveExplanationHeight();

setupTileExtraction(view => {
 tileView = view;
 view.setAngle(crossingAngle, crossing, TILE_HEIGHTS[0]);
 setPhase(phase);
}, progress => {
 playing = false;
 // Give the photon burst twice as much scroll distance as each other stage.
 const position = progress * 6;
 const phaseAtScroll = position < 2 ? position
  : position < 4 ? 2 + (position - 2) / 2 : position - 1;
 setPhase(phaseAtScroll);
});
