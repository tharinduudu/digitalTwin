import { READOUT_BOX_POSITION } from './readout-placement.js';
import { socketFastener } from './fasteners.js';
import * as THREE from './vendor/three.module.js';

// Millimetre source meshes, mounted in the centimetre detector scene.
// STL exports have separate origins; the GLB preserves each recentered mesh.
export function installReadoutEnclosure(view, parts, source) {
  for (const old of [...view.caseShellMeshes, ...view.fallbackHinges]) {
    old.removeFromParent(); old.geometry.dispose();
  }
  if (view.legacyReadoutMount) {
    view.legacyReadoutMount.removeFromParent(); view.legacyReadoutMount.geometry.dispose();
  }
  for (const old of [...view.lid.children]) { old.removeFromParent(); old.geometry?.dispose(); }
  const plastic = new THREE.MeshStandardMaterial({ color: '#8e9396', roughness: .8, metalness: 0, flatShading: true });
  const make = (name, material = plastic) => {
    const geometry = source.getObjectByName(name).geometry.clone();
    geometry.scale(.1, .1, .1);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `Readout ${name} (new enclosure)`;
    mesh.castShadow = true; mesh.receiveShadow = true;
    return mesh;
  };
  const base = make('box');
  // Box: 90° counterclockwise from the previous rail-mounted pose.
  base.geometry.rotateY(Math.PI).rotateZ(-Math.PI / 2);
  // The two upper mounting tabs enter the top T-slot, rather than resting
  // on its shoulders. Their source z≈24.79 mm aligns with rail z=11.16 cm.
  // Pi supports use this same transform to keep the mounting bores aligned.
  base.position.fromArray(READOUT_BOX_POSITION);
  view.readout.add(base);
  parts.enclosure.push(base);
  // Two screws enter upwards through the bottom flaps into the lower T-slot.
  // The original front-groove mount is not used with this enclosure.
  for (const x of [-1.4, 5.8]) {
    const screw = socketFastener(view.silver || plastic, .8);
    screw.name = 'Bottom flap screw and lower-groove T-nut';
    screw.position.set(x, -2.3, 9.41);
    screw.rotation.x = Math.PI / 2;
    view.readout.add(screw);
    parts.enclosureFasteners.push(screw);
  }
  // Lid: 90° clockwise from the previous rail-mounted pose.
  const pivot = new THREE.Vector3(5.85, -4.45, 14.969);
  const cover = make('lid');
  cover.geometry.rotateZ(Math.PI / 2);
  cover.position.set(-3.65, 0, 0);
  view.lid.add(cover);
  view.readout.add(view.lid);
  view.lid.position.copy(pivot);
  view.lid.rotation.set(0, 0, 0);
  view.readoutLatch = new THREE.Group();
  const latch = make('latch');
  latch.geometry.rotateZ(-Math.PI / 2);
  // Latch barrel axis in the recentered STL: y=-8.49942, z=-0.1 mm.
  // Bring that axis to the pivot before applying the opening rotation.
  latch.position.set(.849942, 0, .01);
  view.readoutLatch.add(latch);
  // Axis through the lid's two notch centres, transformed with the lid mesh.
  // Lid source datum (mm): x=-33.618713, y=35.6541, z=-0.7978065.
  view.readoutLatch.position.set(-7.21541, -3.3618713, -.07978065);
  view.lid.add(view.readoutLatch);
  // Rotate enclosure parts independently; keep the circuit in its prior pose.
  view.readout.rotation.set(0, 0, 0);
  view.readout.position.set(-2.2, 0, 1.75);
  view.readout.updateMatrixWorld(true);
  view.sideOpeningCase = true;
  if (view.buildPiCables) {
    for (const cable of view.piCables) { cable.removeFromParent(); cable.geometry?.dispose(); }
    view.buildPiCables();
  }
  view.sourceCaseReady = true;
  view.container.dataset.readoutEnclosure = 'side-opening-v2';
  setReadoutOpening(view, view.lidAngle || 0);
}

export function setReadoutOpening(view, angle) {
  if (view.sideOpeningCase) {
    // Release the latch before swinging the cover around its hinge axis.
    const release = Math.min(1, Math.max(0, angle / .24));
    view.lid.rotation.set(0, Math.max(0, angle - .24), 0);
    // Closed latch folds 90° back along the side wall, not across the face.
    view.readoutLatch.rotation.y = Math.PI / 2 + release * .9;
  } else if (view.sourceCaseReady) view.lid.rotation.set(Math.PI - angle, 0, 0);
  else view.lid.rotation.y = angle;
}
