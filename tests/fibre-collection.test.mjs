import test from 'node:test';
import assert from 'node:assert/strict';
import { rayFibreHit, collectFibre, pointOnFibre } from '../public/fibre-collection.js';

test('rays enter the real finite fibre surface rather than snapping to a nearest point', () => {
  const a=[0,0,-2],b=[0,0,2];
  assert.ok(Math.abs(rayFibreHit([-1,0,0],[1,0,0],2,a,b,.05).distance-.95)<1e-9);
  assert.equal(rayFibreHit([-1,.1,0],[1,0,0],2,a,b,.05),null);
  assert.equal(rayFibreHit([-1,0,3],[1,0,0],2,a,b,.05),null);
});

test('absorption terminates blue path and re-emission precedes a guided arrival', () => {
  const path=[{position:[-1,0,0],timeNs:1},{position:[1,0,0],timeNs:3}];
  const values=[.5,.999,.2];let i=0;
  const c=collectFibre(path,[[0,0,-2],[0,0,2]],.05,()=>values[i++]);
  assert.ok(c.trapped);
  assert.equal(c.path.length,2);
  assert.ok(Math.abs(c.path.at(-1).position[0]+.05)<1e-9);
  assert.ok(c.emissionNs>c.timeNs);
  assert.ok(c.arrivalNs>c.emissionNs);
  assert.deepEqual(pointOnFibre([[0,0,0],[0,0,2],[2,0,2]],.75),[1,0,2]);
  const escaped=collectFibre(path,[[0,0,-2],[0,0,2]],.05,()=>.5);
  assert.equal(escaped.trapped,false);
  assert.equal(escaped.arrivalNs,Infinity);
});
