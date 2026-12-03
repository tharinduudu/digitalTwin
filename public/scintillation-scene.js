import { sampleTilePhotons } from './tile-photons.js';
import { collectFibre, pointOnFibre } from './fibre-collection.js';
import { pointAtTime } from './muon-transport.js';
import { randomGenerator } from './simulation.js';
import * as THREE from 'three';

// Optical effects share the extracted tile's local coordinates.
export class ScintillationScene {
  constructor(group, light, camera, controls, redraw) {
    this.group = group;
    this.light = light;
    this.camera = camera;
    this.controls = controls;
    this.redraw = redraw;
    this.stage = 0;
    this.phase = 0;
    this.angle = 0;
    this.photonPaths = [];
    this.collections = [];
    this.photonGeometry = new THREE.BufferGeometry();
    this.photonPositions = new THREE.BufferAttribute(new Float32Array(192 * 3), 3);
    this.photonGeometry.setAttribute('position', this.photonPositions);
    this.photonGeometry.setDrawRange(0, 0);
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const context = sprite.getContext('2d');
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(.24, '#dcfbff');
    glow.addColorStop(.43, '#1178ef');
    glow.addColorStop(.58, '#1246aa');
    glow.addColorStop(.76, 'rgba(24, 125, 255, .45)');
    glow.addColorStop(1, 'rgba(24, 125, 255, 0)');
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
    const photonTexture = new THREE.CanvasTexture(sprite);
    photonTexture.colorSpace = THREE.SRGBColorSpace;
    this.photons = new THREE.Points(this.photonGeometry,
      new THREE.PointsMaterial({
        map: photonTexture,
        size: .78,
        toneMapped: false,
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }));
    this.photons.renderOrder = 7;
    this.photons.frustumCulled = false;
    this.group.add(this.photons);
    this.greenPositions = new THREE.BufferAttribute(new Float32Array(192 * 3), 3);
    const greenGeometry = new THREE.BufferGeometry();
    greenGeometry.setAttribute('position', this.greenPositions);
    greenGeometry.setDrawRange(0, 0);
    // A white radial sprite tinted green makes the shifted light distinct.
    const greenSprite = sprite.cloneNode();
    const greenContext = greenSprite.getContext('2d');
    const greenGlow = greenContext.createRadialGradient(32,32,0,32,32,32);
    greenGlow.addColorStop(0,'#efffda'); greenGlow.addColorStop(.28,'#67ff35');
    greenGlow.addColorStop(.56,'#169e24'); greenGlow.addColorStop(1,'rgba(20,160,35,0)');
    greenContext.fillStyle=greenGlow;greenContext.fillRect(0,0,64,64);
    this.shifted = new THREE.Points(greenGeometry,new THREE.PointsMaterial({
      map:new THREE.CanvasTexture(greenSprite),size:1.6,transparent:true,depthWrite:false,depthTest:false,toneMapped:false}));
    this.shifted.renderOrder=9;this.shifted.frustumCulled=false;this.group.add(this.shifted);
    this.guidedTrailPositions=new THREE.BufferAttribute(new Float32Array(72*6),3);
    const trailGeometry=new THREE.BufferGeometry();trailGeometry.setAttribute('position',this.guidedTrailPositions);trailGeometry.setDrawRange(0,0);
    this.guidedTrails=new THREE.LineSegments(trailGeometry,new THREE.LineBasicMaterial({color:'#138326',transparent:true,opacity:1,depthTest:false,depthWrite:false,toneMapped:false}));
    this.guidedTrails.renderOrder=8;this.guidedTrails.frustumCulled=false;this.group.add(this.guidedTrails);


    this.muon=new THREE.Mesh(new THREE.SphereGeometry(.25,12,10),new THREE.MeshBasicMaterial({color:'#165ec4',toneMapped:false}));this.group.add(this.muon);
    this.track=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#165ec4',transparent:true,opacity:.95,toneMapped:false}));this.group.add(this.track);
    this.spot=new THREE.Mesh(new THREE.SphereGeometry(.24,16,12),new THREE.MeshBasicMaterial({color:'#c6e9ff',transparent:true,opacity:.7}));this.group.add(this.spot);
    this.updateTrack();
  }
  updateTrack(){const a=this.angle*Math.PI/180;this.track.geometry.dispose();this.track.geometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-Math.tan(a)*5,5.5,0),new THREE.Vector3(Math.tan(a)*5,-4.5,0)]);}
  setAngle(angle, crossing, tileY) {
    this.angle = angle;
    this.updateTrack();
    if (!crossing) {
      this.photonPaths = [];
      return;
    }
    const local = ([x, y, z]) => [x, y - tileY, z];
    const crossingLocal = {entry:local(crossing.entry),exit:local(crossing.exit)};
    const random=randomGenerator(617);
    this.fibrePoints=this.light.curve.getSpacedPoints(160).map(p=>[p.x,p.y-tileY,p.z]);
    const radius=this.light.core.geometry.parameters.radius;
    const candidates=sampleTilePhotons(crossingLocal,1536,random);
    this.collections=[];
    const ordinary=[];
    for(const path of candidates) {
      const collection=collectFibre(path,this.fibrePoints,radius,random);
      if(collection)this.collections.push(collection);
      else if(ordinary.length<120)ordinary.push(path);
    }
    // Highlight intercepted paths from a larger sample so collection is visible.
    // Displayed relative numbers must never be interpreted as collection yield.
    this.collections.sort((a,b)=>Number(b.trapped)-Number(a.trapped));
    this.collections=this.collections.slice(0,72);
    this.photonPaths=[...this.collections.map(c=>c.path),...ordinary].slice(0,192);
    this.redraw();
  }
  setView(name) {
    if (!this.group.visible) return;
    const aim = this.group.position;
    this.controls.target.copy(aim);
    if (name === 'top') this.camera.position.set(0, 39, .01);
    else if (name === 'edge') this.camera.position.set(2, 3, 38);
    else this.camera.position.set(24, 21, 29);
    this.camera.position.add(aim);
    this.controls.update();
    this.redraw();
  }
  setStage(stage, phase) {
    this.stage = stage;
    this.phase = phase;
    this.redraw();
  }
  renderEffects() {
    const t = this.phase;
    const angle = this.angle * Math.PI / 180;
    const y = 5.5 - t * 10;
    this.muon.position.set((.5 - y) * Math.tan(angle), y, 0);
    this.muon.visible = this.stage === 0;
    this.track.visible = this.stage === 0;

    const sensorFired = this.stage === 4 && t >= .23;
    this.spot.visible = this.stage === 1 || this.stage === 2 || sensorFired;
    this.spot.position.set(...(sensorFired ? [-8.098,.35,8.098] : [0,.34,0]));
    this.spot.material.color.set(sensorFired ? '#ed7300' : '#1686ed');
    this.spot.material.opacity = sensorFired ? .25 + .65 * Math.exp(-5 * (t - .23)) : .7;
    this.spot.scale.setScalar(this.stage === 1 ? 1.3 + .7 * t : 1.6);

    this.photons.visible = this.stage === 2 || this.stage === 3;
    this.shifted.visible = this.photons.visible;
    this.guidedTrails.visible=this.photons.visible;
    if (this.photons.visible) {
      const timeNs = this.stage === 2 ? t * 4 : 4 + t * 28;
      let visible = 0;
      for (const path of this.photonPaths) {
        if (timeNs < path[0].timeNs || timeNs > path.at(-1).timeNs) continue;
        this.photonPositions.setXYZ(visible++, ...pointAtTime(path, timeNs));
      }
      this.photonGeometry.setDrawRange(0, visible);
      this.photonPositions.needsUpdate = true;
      let shiftedCount=0,trailCount=0;
      this.guidedHeads=[];
      for(const c of this.collections) {
        if(timeNs<c.emissionNs)continue;
        const elapsed=timeNs-c.emissionNs;
        if(c.trapped && timeNs<c.arrivalNs+.8) {
          const headTime=Math.min(timeNs,c.arrivalNs);
          const tailTime=Math.max(c.emissionNs,headTime-.22);
          this.guidedTrailPositions.setXYZ(trailCount++,...pointOnFibre(this.fibrePoints,(c.along+c.sign*c.speed*(tailTime-c.emissionNs))/c.totalLength));
          this.guidedTrailPositions.setXYZ(trailCount++,...pointOnFibre(this.fibrePoints,(c.along+c.sign*c.speed*(headTime-c.emissionNs))/c.totalLength));
        }
        if(c.trapped && timeNs<=c.arrivalNs) {
          const along=c.along+c.sign*c.speed*elapsed;
          this.guidedHeads.push(along/c.totalLength);
          this.greenPositions.setXYZ(shiftedCount++,...pointOnFibre(this.fibrePoints,along/c.totalLength));
        } else if(!c.trapped && elapsed<.1) {
          // Unguided re-emission leaves the small fibre; it is not sent to a sensor.
          const distance=elapsed*29.9792458/1.59;
          this.greenPositions.setXYZ(shiftedCount++,...c.position.map((value,k)=>value+c.emissionDirection[k]*distance));
        } else if(c.trapped && timeNs-c.arrivalNs<.8) {
          this.greenPositions.setXYZ(shiftedCount++,...pointOnFibre(this.fibrePoints,c.sign<0?0:1));
        }
      }
      this.shifted.geometry.setDrawRange(0,shiftedCount);
      this.greenPositions.needsUpdate=true;
      this.guidedTrails.geometry.setDrawRange(0,trailCount);
      this.guidedTrailPositions.needsUpdate=true;
    }

    if (this.light) {
      const heads=this.guidedHeads || [];
      this.light.glow.material.uniforms.heads.value.set(heads[0] ?? -1, heads[1] ?? -1);
      this.light.glow.material.depthTest=false;
      this.light.glow.visible=(this.stage===2 || this.stage===3) && heads.length>0;
      this.light.core.material.emissiveIntensity = this.stage === 3 || this.stage === 2 ? .22 : .04;
    }
  }
}
