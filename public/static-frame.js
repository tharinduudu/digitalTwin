import * as THREE from './vendor/three.module.js';

// Batching for Detector and the whole-instrument Experiment. Moving enclosure parts, tiles, liners, fibres, sensors
// and electronics are deliberately outside this list. Original nodes remain
// available for the assembly and scroll-driven pages, which do not call this.
export function batchStaticFrame(view) {
 if(view.staticFrameBatch)return view.staticFrameBatch;
 const parts=view.mechanicalParts;
 if(!parts)return null;
 view.model.updateMatrixWorld(true);
 const inverse=view.model.matrixWorld.clone().invert(),groups=new Map();
 const roots=[...parts.uprights,...parts.rails.flat(),...parts.feet,...parts.brackets,...parts.sheetFasteners];
 for(const root of roots)root.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.visible||Array.isArray(mesh.material)||mesh.material.transparent||mesh.material.opacity!==1)return;
  const key=[mesh.geometry.uuid,mesh.material.uuid,mesh.castShadow,mesh.receiveShadow].join(':');
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(mesh);
 });
 const batch=new THREE.Group();batch.name='Fixed frame details';
 let originals=0,draws=0;
 for(const meshes of groups.values()){
  if(meshes.length<2)continue;
  const first=meshes[0],instances=new THREE.InstancedMesh(first.geometry,first.material,meshes.length);
  instances.castShadow=first.castShadow;instances.receiveShadow=first.receiveShadow;
  for(const [i,mesh]of meshes.entries()){
   instances.setMatrixAt(i,new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld));
   mesh.visible=false;
  }
  instances.instanceMatrix.needsUpdate=true;
  instances.computeBoundingBox();instances.computeBoundingSphere();
  batch.add(instances);originals+=meshes.length;draws++;
 }
 view.model.add(batch);
 view.staticFrameBatch={group:batch,originals,draws};
 return view.staticFrameBatch;
}
