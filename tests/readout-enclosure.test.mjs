import { caseMounts } from '../public/readout-placement.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from '../public/vendor/three.module.js';
import { installReadoutEnclosure, setReadoutOpening } from '../public/readout-enclosure.js';

const bytes = await readFile(new URL('../public/assets/readout-box-v2.glb', import.meta.url));
const length = bytes.readUInt32LE(12);
const gltf = JSON.parse(bytes.subarray(20, 20 + length).toString());
const binary = bytes.subarray(28 + length);
const source = new THREE.Group();
for (const node of gltf.nodes) {
  const primitive = gltf.meshes[node.mesh].primitives[0];
  const accessor = gltf.accessors[primitive.attributes.POSITION];
  const view = gltf.bufferViews[accessor.bufferView];
  const positions = Float32Array.from({ length: accessor.count * 3 }, (_, i) => binary.readFloatLE(view.byteOffset + i * 4));
  const mesh = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)));
  mesh.name = node.name; source.add(mesh);
}

test('new CAD keeps all three supplied parts and their millimetre dimensions', () => {
  assert.deepEqual(gltf.nodes.map(n => n.name), ['box', 'lid', 'latch']);
  assert.equal(gltf.extras.box.triangles, 152854);
  assert.equal(gltf.extras.lid.triangles, 78592);
  assert.equal(gltf.extras.latch.triangles, 3892);
  const size = new THREE.Box3().setFromObject(source.getObjectByName('lid')).getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.x - 100) < .001);
});

test('latch releases first and lid stays on its fixed hinge without rotating the circuit', () => {
  const view = { model: new THREE.Group(), readout: new THREE.Group(), lid: new THREE.Group(),
    caseShellMeshes: [], fallbackHinges: [], container: { dataset: {} } };
  view.model.add(view.readout, view.lid);
  const parts = { enclosure: [], enclosureFasteners: [] };
  installReadoutEnclosure(view, parts, source);
  view.model.updateMatrixWorld(true);
  const base = parts.enclosure[0];
  const cover = view.lid.children.find(child => child.isMesh);
  assert.equal(base.material, cover.material);
  assert.equal(base.material, view.readoutLatch.children[0].material);
  assert.equal(base.material.metalness, 0);
  assert.equal(base.material.color.getHexString(), '8e9396');
  assert.equal(view.readout.rotation.z, 0);
  assert.deepEqual(view.readout.position.toArray(), [-2.2, 0, 1.75]);
  const sourceHoles = [[34.476224, -22.518276], [34.476224, 26.481724],
    [-23.523776, -22.518276], [-23.523776, 26.481724]];
  sourceHoles.forEach(([x, y], i) => {
    const hole = new THREE.Vector3(x, y, 7.394966).multiplyScalar(.1)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
      .applyAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
    base.localToWorld(hole);
    const piHole = view.readout.localToWorld(caseMounts()[i]);
    assert.ok(piHole.distanceTo(hole) < 1e-10);
  });
  const baseSize = new THREE.Box3().setFromObject(base).getSize(new THREE.Vector3());
  assert.ok(baseSize.y > baseSize.x);
  assert.equal(parts.enclosureFasteners.length, 2);
  for (const screw of parts.enclosureFasteners) {
    const head = screw.getWorldPosition(new THREE.Vector3());
    const nut = screw.children.at(-1).getWorldPosition(new THREE.Vector3());
    assert.ok(head.y < -1.95);
    assert.ok(nut.y > -1.95 && nut.y < -1.4);
    assert.ok(Math.abs(nut.z - 11.16) < 1e-10);
    assert.ok(Math.abs(head.x - nut.x) < 1e-10);
  }
  const hinge = view.lid.position.clone();
  assert.equal(hinge.x, 5.85);
  assert.equal(view.readoutLatch.parent, view.lid);
  assert.equal(parts.enclosure.length, 1);
  const notch = new THREE.Vector3(-7.21541, -3.3618713, -.07978065);
  for (const angle of [0, .12, 1.9, 0]) {
    setReadoutOpening(view, angle);
    view.model.updateMatrixWorld(true);
    assert.ok(view.readoutLatch.getWorldPosition(new THREE.Vector3()).distanceTo(view.lid.localToWorld(notch.clone())) < 1e-10);
  }
  // Both mounting-tab datums sit inside the top groove, below its shoulders.
  for (const y of [-36, 36]) {
    const tab = new THREE.Vector3(43, y, 24.79).multiplyScalar(.1)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
      .applyAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
    base.localToWorld(tab);
    assert.ok(tab.y < .05 && tab.y > -.35);
    assert.ok(Math.abs(tab.z - 11.16) < .001);
  }
  setReadoutOpening(view, .12);
  assert.ok(Math.abs(view.lid.rotation.y) < 1e-12);
  assert.ok(view.readoutLatch.rotation.y > Math.PI / 2);
  view.model.updateMatrixWorld(true);
  const releasePivot = view.readoutLatch.getWorldPosition(new THREE.Vector3());
  const releaseTip = view.readoutLatch.localToWorld(new THREE.Vector3(1, 0, 0));
  assert.ok(releaseTip.x < releasePivot.x - .4, 'latch releases outward, away from the box interior');
  setReadoutOpening(view, 1.9);
  assert.ok(view.lid.rotation.y > 1.5);
  assert.equal(view.lid.rotation.x, 0);
  assert.equal(view.lid.rotation.z, 0);
  assert.deepEqual(view.lid.position, hinge);
  assert.equal(view.lid.parent, view.readout);
  setReadoutOpening(view, 0);
  assert.ok(Math.abs(view.lid.rotation.y) < 1e-12);
  assert.ok(Math.abs(view.readoutLatch.rotation.y - Math.PI / 2) < 1e-12);
  view.model.updateMatrixWorld(true);
  const pivotPoint = view.readoutLatch.getWorldPosition(new THREE.Vector3());
  const foldedTip = view.readoutLatch.localToWorld(new THREE.Vector3(1, 0, 0));
  assert.ok(foldedTip.z < pivotPoint.z - .99);
  assert.ok(Math.abs(foldedTip.x - pivotPoint.x) < 1e-10);
});
