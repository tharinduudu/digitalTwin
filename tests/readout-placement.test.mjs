import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../public/vendor/three.module.js';
import { BEAM, cableGuide, headerShift, smaLeadPoints, PI_HOLES, caseMounts, mountingShift, READOUT_X, piCableAnchors, roundedCableCurve, transformCableCurve } from '../public/readout-placement.js';

test('readout enclosure is horizontally centred without moving boards within the case', () => {
  assert.equal(2.2 + READOUT_X, 0);
});

test('USB-C and Ethernet anchors follow the mounted Pi CAD', () => {
  const { usbC, ethernet } = piCableAnchors();
  assert.ok(Math.abs(usbC.x + .5218276) < 1e-9);
  assert.ok(Math.abs(usbC.y + 1.7723776) < 1e-9);
  assert.ok(Math.abs(ethernet.y + 9.4573776) < 1e-9);
  assert.ok(ethernet.z > usbC.z);
});

test('all four Pi mounting holes align with the enclosure standoffs', () => {
  const axes = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0));
  const holes = PI_HOLES.map(p => new THREE.Vector3(...p).multiplyScalar(100).applyMatrix4(axes));
  const targets = caseMounts();
  const shift = mountingShift(holes, targets);
  holes.forEach((hole, i) => assert.ok(hole.clone().add(shift).distanceTo(targets[i]) < 1e-12));
  assert.ok(Math.abs(targets[0].distanceTo(targets[1]) - 4.9) < 1e-12);
  assert.ok(Math.abs(targets[0].distanceTo(targets[2]) - 5.8) < 1e-12);
});

test('Pi placement aligns its GPIO housing with the readout socket', () => {
  const socket = new THREE.Vector3(5.9, -4.7, 12.9);
  const header = new THREE.Vector3(6.8, -4.1, 11.7);
  assert.ok(header.clone().add(headerShift(socket, header)).distanceTo(socket) < 1e-12);
});

test('SMA leads exit the vertical beam and stay beside, not behind, the box', () => {
  const port = new THREE.Vector3(-1.6, -3, 15.5);
  const points = smaLeadPoints(port);
  assert.equal(points[0].x, cableGuide().x);
  assert.equal(points[0].z, cableGuide().z);
  assert.ok(points.every(p => p.x <= port.x - 2.25));
  assert.ok(points[0].y < -2.5);
  assert.equal(points.at(-1).z, port.z);
  assert.equal(points.at(-1).x, port.x - 2.25);
});

test('coax guides follow the inner extrusion corner with separate cable centres', () => {
  for (let i = 0; i < 3; i++) {
    const guide = cableGuide(i);
    assert.ok(guide.x > BEAM.x + 1 && guide.x < BEAM.x + 1.4);
    assert.ok(guide.z < BEAM.z - 1 && guide.z > BEAM.z - 1.4);
    if (i) assert.ok(Math.hypot(guide.x - cableGuide(i - 1).x,
      guide.z - cableGuide(i - 1).z) > 0.11);
  }
});

test('rotated readout leads approach the downward-facing SMA inputs from below', () => {
  const port = new THREE.Vector3(1, -4, 16);
  const direction = new THREE.Vector3(0, -1, 0);
  const points = smaLeadPoints(port, 0, direction);
  assert.ok(points.at(-1).distanceTo(new THREE.Vector3(1, -6.25, 16)) < 1e-12);
  assert.ok(points.at(-2).y < points.at(-1).y);
  assert.equal(points[0].x, cableGuide(0).x);
  assert.ok(points.every(point => point.z >= cableGuide(0).z));
});


test('all three routed coax jackets clear the frame, including smooth bends', () => {
  const metal = [];
  for (const x of [-11.16, 11.16]) for (const z of [-11.16, 11.16])
    metal.push(new THREE.Box3(new THREE.Vector3(x-1, -17.85, z-1), new THREE.Vector3(x+1,13.05,z+1)));
  for (const y of [12.05,-.95,-13.95]) {
    for (const z of [-11.16,11.16]) metal.push(new THREE.Box3(new THREE.Vector3(-10.16,y-1,z-1),new THREE.Vector3(10.16,y+1,z+1)));
    for (const x of [-11.16,11.16]) metal.push(new THREE.Box3(new THREE.Vector3(x-1,y-1,-10.16),new THREE.Vector3(x+1,y+1,10.16)));
  }
  for (const [i,y] of [-.5,-2.5,-4.5].entries()) {
    const route = roundedCableCurve(smaLeadPoints(new THREE.Vector3(-3.4,y,15.5), i));
    for (const point of route.getPoints(1000)) for (const box of metal)
      assert.ok(box.distanceToPoint(point) > .055, 'coax jacket must not enter an extrusion');
  }
});


test('assembly reparenting retains the installed cable route exactly', () => {
  const original = roundedCableCurve(smaLeadPoints(new THREE.Vector3(-3.4,-.5,15.5)));
  const matrix = new THREE.Matrix4().makeTranslation(2,-5,3).multiply(new THREE.Matrix4().makeRotationZ(.4));
  const moved = transformCableCurve(original, matrix);
  for (let i=0;i<=100;i++) assert.ok(moved.getPoint(i/100).distanceTo(original.getPoint(i/100).applyMatrix4(matrix)) < 1e-12);
});
