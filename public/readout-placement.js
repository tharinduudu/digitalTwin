import * as THREE from './vendor/three.module.js';

export const BEAM = { x: -11.16, z: 11.16 };
// Three thin coax leads sit just inside the inward-facing extrusion corner.
export function cableGuide(index = 0) {
  return { x: BEAM.x + 1.08 + index * 0.13, z: BEAM.z - 1.08 - index * 0.13 };
}
export const READOUT_X = -2.2;

// Hole centres from the Pi 5 CAD (metres), at the PCB underside.
export const PI_HOLES = [
  [0.0035, 0.001645, -0.0035], [0.0035, 0.001645, -0.0525],
  [0.0615, 0.001645, -0.0035], [0.0615, 0.001645, -0.0525],
];

// Shared source-to-scene registration for the current enclosure.
export const READOUT_BOX_POSITION = [2.2, -4.45, 11.889];
export function boxPointToReadout([x, y, z]) {
  // Same Ry(180°), Rz(-90°), mm-to-cm transform used by the box mesh.
  return new THREE.Vector3(READOUT_BOX_POSITION[0] + y / 10,
    READOUT_BOX_POSITION[1] + x / 10, READOUT_BOX_POSITION[2] - z / 10);
}
export function caseMounts() {
  // Centres fitted to the four support bores in the source STL (49 × 58 mm).
  return [[34.476224, -22.518276], [34.476224, 26.481724],
    [-23.523776, -22.518276], [-23.523776, 26.481724]]
    .map(([x, y]) => boxPointToReadout([x, y, 7.394966]));
}

export function mountingShift(holes, targets) {
  const mean = points => points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
  return mean(targets).sub(mean(holes));
}

export function piCableAnchors() {
  const axes = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0));
  const firstHole = new THREE.Vector3(...PI_HOLES[0]).multiplyScalar(100).applyMatrix4(axes);
  const origin = caseMounts()[0].clone().sub(firstHole);
  const point = raw => new THREE.Vector3(...raw).multiplyScalar(100).applyMatrix4(axes).add(origin);
  // Opening-face centres from OBJ5144 (USB-C) and OBJ4358 (RJ45) in the Pi CAD.
  return { usbC: point([0.0112, 0.004081, 0.0012]),
    ethernet: point([0.08805, 0.008601, -0.01025]) };
}

export function headerShift(socket, header) {
  return socket.clone().sub(header);
}

export function smaLeadPoints(port, index = 0, direction = new THREE.Vector3(-1, 0, 0)) {
  const guide = cableGuide(index);
  if (Math.abs(direction.y) > .5) {
    const end = port.clone().addScaledVector(direction, 2.25);
    const approach = port.clone().addScaledVector(direction, 4);
    return [new THREE.Vector3(guide.x, approach.y, guide.z),
      new THREE.Vector3(guide.x, approach.y, port.z),
      new THREE.Vector3(guide.x + 1, approach.y, port.z), approach, end];
  }
  // Drop below the middle rail before coming out to the front. Rise again
  // beside the enclosure, where there is no extrusion between cable and port.
  const exitY = Math.min(port.y - 1, -2.65) - index * .22;
  const frontZ = Math.max(13.5, port.z + .8 + index * .12);
  const approachX = port.x - 3.1;
  return [
    new THREE.Vector3(guide.x, exitY, guide.z),
    new THREE.Vector3(guide.x + .65, exitY, guide.z),
    new THREE.Vector3(guide.x + .65, exitY, frontZ),
    new THREE.Vector3(approachX, exitY, frontZ),
    new THREE.Vector3(approachX, port.y, frontZ),
    new THREE.Vector3(approachX, port.y, port.z),
    new THREE.Vector3(port.x - 2.25, port.y, port.z),
  ];
}

// Quadratic corner fillets stay inside each control-point triangle, unlike
// interpolating splines that can bow back into a rail after routing around it.
export function roundedCableCurve(points, radius = .22) {
  const curve = new THREE.CurvePath();
  let previous = points[0].clone();
  for (let i = 1; i < points.length - 1; i++) {
    const corner = points[i];
    const trim = Math.min(radius, corner.distanceTo(points[i - 1]) * .35,
      corner.distanceTo(points[i + 1]) * .35);
    const before = corner.clone().add(points[i - 1].clone().sub(corner).normalize().multiplyScalar(trim));
    const after = corner.clone().add(points[i + 1].clone().sub(corner).normalize().multiplyScalar(trim));
    if (previous.distanceTo(before) > 1e-8) curve.add(new THREE.LineCurve3(previous, before));
    curve.add(new THREE.QuadraticBezierCurve3(before, corner.clone(), after));
    previous = after;
  }
  curve.add(new THREE.LineCurve3(previous, points.at(-1).clone()));
  return curve;
}

// Preserve an installed curve exactly when an assembly part changes parent.
export function transformCableCurve(curve, matrix) {
  const registration = matrix.clone();
  return new class extends THREE.Curve {
    getPoint(t, target = new THREE.Vector3()) {
      return curve.getPoint(t, target).applyMatrix4(registration);
    }
  }();
}
