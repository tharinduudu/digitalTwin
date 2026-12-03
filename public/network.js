import { decodeSnapshot, filterInstitutions, groupInstitutions, networkTotals, STATUS } from './network-data.js';
import { loadNetworkSnapshot } from './network-source.js';
import { NetworkGlobe } from './network-globe.js';

const $ = id => document.getElementById(id);
const integer = new Intl.NumberFormat('en-US');
let stations = [];
let globe;
let selectedId;


function selectStation(id, focus = true) {
  const station = stations.find(s => s.id === id || s.members.some(member => member.id === id));
  if (!station) return;
  id = station.id;
  selectedId = id;
  const status = STATUS[station.status];
  $('station-name').textContent = station.displayName;
  $('station-place').textContent = `${station.id === 'Singapore_BrasBasah_1' ? 'Bras Basah' : station.city} / ${station.country}`;
  $('selected-location').textContent = `${station.country} / ${station.displayName}`;
  $('station-status').textContent = status.label;
  $('station-status').style.color = status.color;
  $('station-latest').textContent = station.latest || 'Not available';
  const facts = [
    ['Detectors listed', integer.format(station.detectorCount)],
    ['With recent data', integer.format(station.recentCount)],
    ['With data available', integer.format(station.availableCount)],
    ['Institution type', station.institutionType === 'school' ? 'School' : station.institutionType === 'university' ? 'University' : 'Research site'],
  ];
  $('station-facts').replaceChildren(...facts.map(([key, value]) => {
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = key;
    dd.textContent = value;
    row.append(dt, dd);
    return row;
  }));
  $('station-portal').href = station.portalUrl;
  $('station-portal').title = `Explore ${station.displayName} in the data portal`;
  for (const button of $('station-list').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.id === id));
  }
  const url = new URL(window.location.href);
  url.searchParams.set('station', id);
  history.replaceState(null, '', url);
  globe?.select(id, focus);
  if (!globe?.controls.autoRotate) $('rotate-globe').setAttribute('aria-pressed', 'false');
}

function updateList() {
  const visible = filterInstitutions(stations, {
    query: $('station-search').value,
    country: $('country-filter').value,
    status: $('status-filter').value,
  });
  $('result-count').textContent = `${visible.length} / ${stations.length}`;
  $('no-results').hidden = visible.length > 0;
  $('station-list').replaceChildren(...visible.map(station => {
    const button = document.createElement('button');
    button.className = 'station-row';
    button.dataset.id = station.id;
    button.setAttribute('aria-pressed', String(station.id === selectedId));
    button.title = `${station.displayName}: ${STATUS[station.status].label}`;
    const dot = document.createElement('span');
    dot.className = `dot ${station.status}`;
    const label = document.createElement('span');
    const name = document.createElement('strong');
    const place = document.createElement('small');
    name.textContent = station.displayName;
    place.textContent = `${station.detectorCount} ${station.detectorCount === 1 ? 'detector' : 'detectors'} listed · ${station.city} / ${station.country}`;
    label.append(name, place);
    button.append(dot, label);
    button.addEventListener('click', () => selectStation(station.id));
    return button;
  }));
  globe?.setVisible(new Set(visible.map(s => s.id)));
}

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return response.json();
}

async function start() {
  const snapshot = await loadNetworkSnapshot(document.baseURI);
  const records = decodeSnapshot(snapshot);
  stations = groupInstitutions(records);
  const totals = networkTotals(records);
  totals.records = stations.length;
  for (const key of ['records', 'countries', 'recent', 'available']) $('total-' + key).textContent = totals[key];
  const captured = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(snapshot.capturedAt));
  $('snapshot-label').textContent = `Station information from ${captured} UTC`;
  for (const country of [...new Set(stations.map(s => s.country))].sort()) {
    const option = document.createElement('option');
    option.value = country;
    option.textContent = country;
    $('country-filter').append(option);
  }
  updateList();
  selectStation(new URLSearchParams(window.location.search).get('station') || 'GSU_Atlanta_Baseline', false);
  if (!selectedId) selectStation(stations[0].id, false);
  try {
    const land = await loadJson('./assets/network-land.geojson');
    globe = new NetworkGlobe($('network-globe'), $('location-labels'), stations, land, id => selectStation(id));
    globe.select(selectedId, false);
    updateInstitutionFlags();
    updateList();
  } catch (error) {
    console.error(error);
    $('globe-error').hidden = false;
    for (const button of document.querySelectorAll('.globe-tools button:not(#full-screen)')) button.disabled = true;
  }
}

function updateInstitutionFlags() {
  globe?.setInstitutionFlags({ school: $('school-flags').checked, university: $('university-flags').checked });
}
for (const id of ['school-flags', 'university-flags']) $(id).addEventListener('change', updateInstitutionFlags);

for (const id of ['station-search', 'country-filter', 'status-filter']) $(id).addEventListener('input', updateList);
$('clear-filters').addEventListener('click', () => {
  $('station-search').value = '';
  $('country-filter').value = '';
  $('status-filter').value = '';
  updateList();
});
$('home-globe').addEventListener('click', () => globe?.home());
$('zoom-in').addEventListener('click', () => globe?.zoom(0.8));
$('zoom-out').addEventListener('click', () => globe?.zoom(1.25));
$('rotate-globe').addEventListener('click', () => {
  if (!globe) return;
  globe.destination = null;
  globe.controls.autoRotate = !globe.controls.autoRotate;
  $('rotate-globe').setAttribute('aria-pressed', String(globe.controls.autoRotate));
});
$('full-screen').addEventListener('click', async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { $('full-screen').title = 'Full screen is unavailable in this browser'; }
});
window.addEventListener('DOMContentLoaded', () => window.lucide?.createIcons());
start().catch(error => {
  console.error(error);
  $('station-name').textContent = 'Institution data unavailable';
  $('globe-error').hidden = false;
});
