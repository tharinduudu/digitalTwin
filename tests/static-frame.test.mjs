import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three.module.js';
import {batchStaticFrame} from '../public/static-frame.js';

test('fixed identical parts batch without changing geometry or moving components',()=>{
 const model=new THREE.Group(),geometry=new THREE.BoxGeometry(1,2,3),material=new THREE.MeshStandardMaterial();
 const rails=[-5,5].map(x=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.x=x;model.add(mesh);return mesh;});
 const lid=new THREE.Mesh(geometry,material);model.add(lid);
 const tile=new THREE.Mesh(geometry,material);model.add(tile);
 const transparent=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({transparent:true,opacity:.2}));model.add(transparent);
 const view={model,mechanicalParts:{uprights:[],rails:[rails],feet:[transparent],brackets:[],sheetFasteners:[]}};
 const result=batchStaticFrame(view),instances=result.group.children[0];
 assert.equal(result.originals,2);assert.equal(result.draws,1);
 assert.equal(instances.count,2);
 assert.equal(instances.geometry,geometry);assert.equal(instances.material,material);
 const matrix=new THREE.Matrix4();
 rails.forEach((rail,i)=>{assert.equal(rail.visible,false);instances.getMatrixAt(i,matrix);assert.equal(matrix.elements[12],rail.position.x);});
 assert.equal(lid.visible,true);assert.equal(tile.visible,true);assert.equal(transparent.visible,true);
 assert.equal(batchStaticFrame(view),result,'repeated setup must not duplicate the frame');
});
