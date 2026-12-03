const $ = id => document.getElementById(id);
const viewer = $('build-viewer');
let chapter = 'frame';
let previousSteps = '';
function minimize(value) {
  document.querySelector('.build-guide').classList.toggle('panel-minimized', value);
  $('panel-restore').hidden = !value;
  $('panel-minimize').setAttribute('aria-expanded', String(!value));
  $('panel-restore').setAttribute('aria-expanded', String(!value));
}
$('panel-minimize').addEventListener('click', () => minimize(true));
$('panel-restore').addEventListener('click', () => minimize(false));
if (matchMedia('(max-width:760px)').matches) minimize(true);
for (const button of document.querySelectorAll('[data-chapter]')) button.addEventListener('click', () => {
  if (button.dataset.chapter === chapter) return;
  chapter = button.dataset.chapter;
  previousSteps = '';
  $('build-count').textContent = 'Loading guide';
  $('build-error').hidden = true;
  viewer.parentElement.dataset.ready = 'false';
  viewer.src = `./assembly-guide/${chapter}.html`;
  viewer.title = `Interactive ${chapter} assembly guide`;
  for (const tab of document.querySelectorAll('[data-chapter]')) tab.setAttribute('aria-pressed', String(tab.dataset.chapter === chapter));
});
window.addEventListener('message', event => {
  if (event.source !== viewer.contentWindow || event.origin !== location.origin) return;
  const data = event.data;
  if (data?.channel === 'glowcost-guide-error') {
    $('build-error').textContent = data.message;
    $('build-error').hidden = false;
    return;
  }
  if (data?.channel !== 'glowcost-guide' || !Array.isArray(data.steps) || !Number.isInteger(data.index)) return;
  viewer.parentElement.dataset.ready = 'true';
  chapter = data.chapter;
  viewer.title = `Interactive ${chapter} assembly guide`;
  for (const tab of document.querySelectorAll('[data-chapter]')) tab.setAttribute('aria-pressed', String(tab.dataset.chapter === chapter));
  $('build-count').textContent = `${chapter === 'frame' ? 'FRAME' : 'DETECTOR'} / ${data.index + 1} OF ${data.steps.length}`;
  $('build-title').textContent = data.title;
  $('build-note').textContent = data.note || '';
  const partNames = {nut:'T-nuts',screw:'frame screws',sscrew:'sheet / mounting screws',pscrew:'Pi screws',sheet:'acrylic sheets',liner:'liners',tile:'tile units',box:'readout box',pi:'Raspberry Pi',hat:'readout board',bracket:'brackets',rail:'rails',note:'labels',foot:'feet'};
  $('build-parts').textContent = Object.entries(data.parts).filter(([,count]) => count > 0).map(([name,count]) => `${count} × ${partNames[name] || name}`).join(' · ');
  const signature = chapter + JSON.stringify(data.steps);
  if (signature !== previousSteps) {
    $('build-steps').replaceChildren(...data.steps.map((step,index) => {
      const button = document.createElement('button');
      const number = document.createElement('span');
      const title = document.createElement('span');
      number.textContent = String(index + 1).padStart(2,'0');
      title.textContent = step.title;
      button.append(number,title);
      button.addEventListener('click', () => viewer.contentWindow.postMessage({channel:'glowcost-guide-control',action:'step',index},location.origin));
      return button;
    }));
    previousSteps = signature;
  }
  for (const [index,button] of [...$('build-steps').children].entries()) {
    if (index === data.index) button.setAttribute('aria-current','step');
    else button.removeAttribute('aria-current');
  }
});
