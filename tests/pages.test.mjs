import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { Simulation as BrowserSimulation } from '../public/simulation.js';
import { Simulation as ServerSimulation } from '../simulation.mjs';

test('public and local demonstrations share the tested simulation', () => {
  assert.equal(BrowserSimulation, ServerSimulation);
  const state = new BrowserSimulation({ now: 6000000 }).snapshot(6000000);
  assert.equal(state.source, 'simulation');
  assert.equal(state.target, undefined);
  assert.equal(state.model.name, 'Guan et al. sea-level muons');
  assert.equal(state.history.length, 15);
});

test('browser entry points work beneath a GitHub project path', async () => {
  const root = new URL('../public/', import.meta.url);
  const names = (await readdir(root)).filter(name => /\.(html|js)$/.test(name));
  for (const name of names) {
    const source = await readFile(new URL(name, root), 'utf8');
    assert.doesNotMatch(source, /["'`]\/(?:assets|vendor|app\.js|styles\.css|api)\b/, name);
  }
});

test('the simulation and assembly guide link to one another', async () => {
  const simulation = await readFile(new URL('../public/detector.html', import.meta.url), 'utf8');
  const assembly = await readFile(new URL('../public/assembly.html', import.meta.url), 'utf8');
  assert.match(simulation, /href="\.\/assembly\.html"/);
  assert.match(assembly, /href="\.\/detector\.html"/);
});

test('primary pages keep the same four destinations and accessible current-page state', async () => {
  for (const entry of ['index','network','detector','investigate','learn','scintillation','assembly','assembly-classic','probe']) {
    const html = await readFile(new URL(`../public/${entry}.html`,import.meta.url),'utf8');
    const navigation = html.match(/<nav class="site-navigation"[\s\S]*?<\/nav>/)?.[0];
    assert.ok(navigation,entry);
    assert.deepEqual([...navigation.matchAll(/href="\.\/([^"]+)"/g)].map(m=>m[1]),['index.html','detector.html','investigate.html','learn.html'],entry);
    assert.equal([...navigation.matchAll(/aria-current="page"/g)].length,1,entry);
    assert.match(html,/href="\.\/responsive\.css"/,entry);
  }
});

test('merged learning opens advanced workbenches separately and ships all scene posters', async () => {
  const html=await readFile(new URL('../public/learn.html',import.meta.url),'utf8');
  for(const branch of ['assembly','probe']) assert.match(html,new RegExp(`href="\\./${branch}\\.html" target="_blank" rel="noopener"`));
  assert.ok(html.indexOf('id="tile-extraction"')<html.indexOf('id="build-heading"'));
  assert.ok(html.indexOf('id="build-heading"')<html.indexOf('id="electronics-heading"'));
  for(const name of ['network','detector','experiment','tile','board']) {
    const bytes=await readFile(new URL(`../public/assets/${name}-preview.webp`,import.meta.url));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
});
