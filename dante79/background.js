// DANTE79 - service worker
let speakQueue = [];
let speaking = false;
let italianVoice = null;
let captureTimer = null;
let currentSettings = null;

async function setState(patch) {
  const cur = (await chrome.storage.session.get('state')).state || {};
  const next = Object.assign({}, cur, patch);
  await chrome.storage.session.set({ state: next });
  chrome.runtime.sendMessage({ type: 'stateChanged', state: next }).catch(() => {});
  return next;
}
async function getState() {
  return (await chrome.storage.session.get('state')).state || { active: false, status: 'Ferma' };
}

async function ensureOffscreen() {
  const contexts = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (contexts.length) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['USER_MEDIA', 'AUDIO_PLAYBACK'],
    justification: 'Ascoltare l audio della scheda del gioco per tradurlo in italiano'
  });
}

async function sendToOffscreen(msg) {
  for (let i = 0; i < 10; i++) {
    try { return await chrome.runtime.sendMessage(Object.assign({ target: 'offscreen' }, msg)); }
    catch (e) { await new Promise(r => setTimeout(r, 250)); }
  }
  throw new Error('Componente audio non pronto. Riprova.');
}

async function startTranslation(tabId, settings) {
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab || !/^https?:/.test(tab.url || '')) {
    throw new Error('Apri prima la pagina del gioco in streaming, poi premi Avvia.');
  }
  await ensureOffscreen();
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['overlay.js'] });
  } catch (e) { /* sottotitoli non disponibili su questa pagina: la voce funziona comunque */ }
  let streamId = null;
  if (settings.source !== 'mic') {
    streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tabId });
  }
  await setState({ active: true, tabId, status: 'Avvio ascolto...', lastOriginal: '', lastTranslated: '' });
  await chrome.action.setBadgeText({ text: 'IT' });
  await chrome.action.setBadgeBackgroundColor({ color: '#7c3aed' });
  const res = await sendToOffscreen({ type: 'start', streamId, settings });
  if (res && res.ok === false) throw new Error(res.error || 'Avvio non riuscito');
  await setState({ active: true, status: 'In ascolto: gioco in traduzione' });
  chrome.tabs.sendMessage(tabId, { type: 'subtitle', translated: 'Traduzione attiva: ascolto le voci del gioco...', original: '' }).catch(() => {});
  currentSettings = settings;
  startCaptureLoop(tabId, tab.windowId, settings);
}

function startCaptureLoop(tabId, windowId, settings) {
  stopCaptureLoop();
  if (!settings.textMode || settings.textMode === 'off') return;
  const every = settings.textMode === 'full' ? 4000 : 2500;
  const shot = async () => {
    const st = await getState();
    if (!st.active || st.tabId !== tabId) { stopCaptureLoop(); return; }
    try {
      const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 72 });
      await sendToOffscreen({ type: 'ocrFrame', dataUrl, textMode: settings.textMode, settings });
    } catch (e) { /* scheda non visibile o pagina protetta: riprova al prossimo giro */ }
  };
  captureTimer = setInterval(shot, every);
  setTimeout(shot, 1200);
}
function stopCaptureLoop() { if (captureTimer) clearInterval(captureTimer); captureTimer = null; }

async function stopTranslation(status) {
  stopCaptureLoop();
  speakQueue = []; speaking = false;
  chrome.tts.stop();
  try { await sendToOffscreen({ type: 'stop' }); } catch (e) {}
  const st = await getState();
  if (st.tabId) chrome.tabs.sendMessage(st.tabId, { type: 'clearSubtitle' }).catch(() => {});
  await chrome.action.setBadgeText({ text: '' });
  await setState({ active: false, status: status || 'Ferma' });
}

async function pickItalianVoice() {
  if (italianVoice) return italianVoice;
  const voices = await chrome.tts.getVoices().catch(() => []);
  const it = voices.filter(v => (v.lang || '').toLowerCase().startsWith('it'));
  italianVoice = (it.find(v => /elsa|isabella|female|donna/i.test(v.voiceName || '')) || it[0] || {}).voiceName || null;
  return italianVoice;
}

async function speakNext() {
  if (speaking || !speakQueue.length) return;
  const item = speakQueue.shift();
  speaking = true;
  sendToOffscreen({ type: 'duck', on: true }).catch(() => {});
  const voiceName = await pickItalianVoice();
  chrome.tts.speak(item.text, {
    lang: 'it-IT', voiceName: voiceName || undefined,
    rate: item.rate || 1.12, pitch: 1.0, volume: 1.0,
    onEvent: (ev) => {
      if (['end', 'interrupted', 'cancelled', 'error'].includes(ev.type)) {
        speaking = false;
        if (!speakQueue.length) sendToOffscreen({ type: 'duck', on: false }).catch(() => {});
        speakNext();
      }
    }
  });
}

function enqueueSpeak(text, rate) {
  if (!text) return;
  if (speakQueue.length >= 2) speakQueue.shift(); // tieni solo le frasi recenti
  speakQueue.push({ text, rate });
  speakNext();
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
      if (msg.type === 'start') { await startTranslation(msg.tabId, msg.settings); sendResponse({ ok: true }); }
      else if (msg.type === 'stop') { await stopTranslation(); sendResponse({ ok: true }); }
      else if (msg.type === 'getState') { sendResponse({ ok: true, state: await getState() }); }
      else if (msg.type === 'speak') { enqueueSpeak(msg.text, msg.rate); sendResponse({ ok: true }); }
      else if (msg.type === 'testVoice') { enqueueSpeak('Ciao, la voce italiana funziona. Buon gioco!', 1.05); sendResponse({ ok: true }); }
      else if (msg.type === 'subtitle' || msg.type === 'textOverlay') {
        const st = await getState();
        if (msg.type === 'subtitle') await setState({ lastOriginal: msg.original || '', lastTranslated: msg.translated || '' });
        if (st.tabId) chrome.tabs.sendMessage(st.tabId, msg).catch(() => {});
        sendResponse({ ok: true });
      }
      else if (msg.type === 'status') { await setState({ status: msg.status }); sendResponse({ ok: true }); }
      else if (msg.type === 'fatal') { await stopTranslation(msg.status); await chrome.action.setBadgeText({ text: '!' }); sendResponse({ ok: true }); }
      else sendResponse({ ok: false });
    } catch (e) {
      await setState({ active: false, status: 'Errore: ' + (e.message || e) }).catch(() => {});
      sendResponse({ ok: false, error: e.message || String(e) });
    }
  })();
  return true;
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const st = await getState();
  if (st.active && st.tabId === tabId) stopTranslation('Ferma (scheda chiusa)');
});
