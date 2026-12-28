const $ = (id) => document.getElementById(id);
const DEFAULTS = { textMode: 'full', sourceLang: 'en-US', voice: true, subtitles: true, readTexts: false, duck: true, rate: 1.12, source: 'tab' };
let active = false;

function readSettings() {
  return {
    textMode: $('textMode').value, sourceLang: $('sourceLang').value,
    voice: $('voice').checked, subtitles: $('subtitles').checked,
    readTexts: $('readTexts').checked, duck: $('duck').checked,
    rate: parseFloat($('rate').value), source: $('source').value
  };
}
function applySettings(s) {
  $('textMode').value = s.textMode; $('sourceLang').value = s.sourceLang;
  $('voice').checked = s.voice; $('subtitles').checked = s.subtitles;
  $('readTexts').checked = s.readTexts; $('duck').checked = s.duck;
  $('rate').value = s.rate; $('source').value = s.source;
}
function render(state) {
  active = !!(state && state.active);
  $('status').textContent = (state && state.status) || 'Ferma';
  const b = $('toggle');
  b.textContent = active ? '⏹ Ferma traduzione' : '▶ Avvia traduzione';
  b.className = active ? 'stop' : '';
  if (state && state.lastTranslated) {
    $('last').innerHTML = '<b>Ultima frase:</b> ' + state.lastTranslated.replace(/</g, '&lt;');
  }
}
async function refresh() {
  const res = await chrome.runtime.sendMessage({ type: 'getState' }).catch(() => null);
  if (res && res.state) render(res.state);
}
$('toggle').addEventListener('click', async () => {
  const settings = readSettings();
  await chrome.storage.local.set({ settings });
  $('toggle').disabled = true;
  try {
    if (active) {
      await chrome.runtime.sendMessage({ type: 'stop' });
    } else {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      $('status').textContent = 'Avvio...';
      const res = await chrome.runtime.sendMessage({ type: 'start', tabId: tab && tab.id, settings });
      if (res && res.ok === false) $('status').textContent = 'Errore: ' + res.error;
    }
  } catch (e) { $('status').textContent = 'Errore: ' + e.message; }
  $('toggle').disabled = false;
  refresh();
});
['textMode','sourceLang','voice','subtitles','readTexts','duck','rate','source'].forEach(id => {
  $(id).addEventListener('change', () => chrome.storage.local.set({ settings: readSettings() }));
});
$('setup').addEventListener('click', (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); });
chrome.runtime.onMessage.addListener((msg) => { if (msg.type === 'stateChanged') render(msg.state); });
(async () => {
  const { settings } = await chrome.storage.local.get('settings');
  applySettings(Object.assign({}, DEFAULTS, settings || {}));
  refresh();
})();
