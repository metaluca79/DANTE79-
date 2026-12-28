// Ascolto voci del gioco + OCR testi a schermo + traduzione in italiano
let active = false;
let settings = {};
let stream = null, audioCtx = null, gainNode = null;
let recognition = null, recClone = null, restartTimer = null;
let translateChain = Promise.resolve();
let recent = []; // {norm, time} anti-doppioni voce/testi
let ocrWorker = null, ocrBusy = false, lastOcrNorm = '';

const send = (msg) => chrome.runtime.sendMessage(msg).catch(() => {});
const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9 ]/gi, ' ').replace(/\s+/g, ' ').trim();

function seenRecently(text) {
  const n = norm(text); const now = Date.now();
  recent = recent.filter(r => now - r.time < 25000);
  if (n.length > 8 && recent.some(r => r.norm === n || r.norm.includes(n) || n.includes(r.norm))) return true;
  recent.push({ norm: n, time: now });
  return false;
}

async function translateText(text, sl) {
  const src = (sl || 'en').slice(0, 2);
  try {
    const u = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + src + '&tl=it&dt=t&q=' + encodeURIComponent(text);
    const r = await fetch(u);
    const d = await r.json();
    const out = (d[0] || []).map(s => s[0]).join('').trim();
    if (out) return out;
    throw new Error('vuota');
  } catch (e) {
    const u2 = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text.slice(0, 450)) + '&langpair=' + src + '|it';
    const r2 = await fetch(u2);
    const d2 = await r2.json();
    const out2 = ((d2.responseData || {}).translatedText || '').trim();
    if (out2 && !/QUERY LENGTH|INVALID/i.test(out2)) return out2;
    throw new Error('Traduzione non riuscita: controlla la connessione.');
  }
}

function queueTranslation(original, speakIt) {
  translateChain = translateChain.then(async () => {
    if (!active) return;
    try {
      const it = await translateText(original, settings.sourceLang);
      if (!active) return;
      if (settings.subtitles !== false) send({ type: 'subtitle', original, translated: it });
      if (speakIt && settings.voice !== false) send({ type: 'speak', text: it, rate: settings.rate || 1.12 });
    } catch (e) {
      send({ type: 'status', status: e.message });
      if (settings.subtitles !== false) send({ type: 'subtitle', original, translated: original });
    }
  });
  return translateChain;
}

function cleanTranscript(t) {
  return (t || '').replace(/\[(music|musica|applause|laughter)[^\]]*\]/gi, ' ').replace(/\s+/g, ' ').trim();
}

function startRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    send({ type: 'fatal', status: 'Riconoscimento vocale non disponibile in questo Brave. Aggiorna Brave alla versione 1.100 o superiore.' });
    return;
  }
  recognition = new SR();
  recognition.lang = settings.sourceLang || 'en-US';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  if ('processLocally' in recognition && (settings.sourceLang || 'en').startsWith('en')) {
    try { recognition.processLocally = true; } catch (e) {}
  }
  recognition.onresult = (ev) => {
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const txt = cleanTranscript(ev.results[i][0].transcript);
      if (!txt) continue;
      if (ev.results[i].isFinal) {
        if (txt.length >= 3 && !seenRecently(txt)) queueTranslation(txt, true);
      } else if (settings.subtitles !== false) {
        send({ type: 'subtitle', original: txt, translated: '', interim: true });
      }
    }
  };
  recognition.onerror = (ev) => {
    if (!active) return;
    const err = ev.error || '';
    if (err === 'no-speech' || err === 'aborted') return;
    if (err === 'network' || err === 'language-not-supported' || err === 'service-not-allowed') {
      send({ type: 'fatal', status: 'Modello vocale inglese di Brave non pronto. Apri brave://settings/privacy, attiva "On-device speech recognition" su English (scarica circa 700 MB), poi riprova. Serve Brave 1.100 o superiore.' });
      stopAll();
    } else if (err === 'not-allowed') {
      send({ type: 'fatal', status: 'Permesso audio negato. Controlla i permessi del microfono/scheda in Brave e riprova.' });
      stopAll();
    } else {
      send({ type: 'status', status: 'Ascolto interrotto (' + err + '), riavvio...' });
    }
  };
  recognition.onend = () => {
    if (recClone) { try { recClone.stop(); } catch (e) {} recClone = null; }
    if (active) restartTimer = setTimeout(() => { if (active) startRecognition(); }, 350);
  };
  try {
    if (settings.source === 'mic') recognition.start();
    else {
      recClone = stream.getAudioTracks()[0].clone();
      recognition.start(recClone);
    }
  } catch (e) {
    send({ type: 'fatal', status: 'Brave non accetta l audio della scheda (' + e.message + '). Aggiorna Brave, oppure scegli "Microfono" nelle opzioni dell estensione.' });
    stopAll();
  }
}

async function ensureOcr() {
  if (ocrWorker) return ocrWorker;
  if (typeof Tesseract === 'undefined') throw new Error('Motore OCR non caricato');
  send({ type: 'status', status: 'Preparo la lettura dei testi a schermo...' });
  ocrWorker = await Tesseract.createWorker('eng', Tesseract.OEM.LSTM_ONLY, {
    workerPath: chrome.runtime.getURL('vendor/worker.min.js'),
    corePath: chrome.runtime.getURL('vendor/tesseract-core-simd-lstm.wasm.js'),
    langPath: chrome.runtime.getURL('vendor'),
    gzip: true, cacheMethod: 'none', workerBlobURL: false
  });
  return ocrWorker;
}

function loadImage(dataUrl) {
  return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = dataUrl; });
}

// Ritaglia (banda sottotitoli o schermata completa), ridimensiona e prepara per OCR
async function prepareFrame(dataUrl, mode) {
  const img = await loadImage(dataUrl);
  const W = img.naturalWidth, H = img.naturalHeight;
  let sx = 0, sy = 0, sw = W, sh = H;
  if (mode === 'subtitles') { sx = W * 0.04; sw = W * 0.92; sy = H * 0.66; sh = H * 0.34; }
  const scale = Math.min(1, 1440 / sw);
  const cw = Math.round(sw * scale), ch = Math.round(sh * scale);
  const canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
  const data = ctx.getImageData(0, 0, cw, ch); const p = data.data;
  for (let i = 0; i < p.length; i += 4) {
    let g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    g = Math.max(0, Math.min(255, (g - 128) * 1.35 + 128)); // contrasto
    if (mode === 'subtitles') g = 255 - g; // sottotitoli chiari su fondo scuro -> testo scuro
    p[i] = p[i + 1] = p[i + 2] = g;
  }
  ctx.putImageData(data, 0, 0);
  return { canvas, sx, sy, sw, sh, W, H, cw, ch };
}

function goodLine(text, conf) {
  const t = (text || '').replace(/\s+/g, ' ').trim();
  if (t.length < 3 || conf < 52) return false;
  const letters = (t.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  if (letters / t.length < 0.55) return false;
  if (!/[aeiouAEIOU]/.test(t) && t.length > 5) return false;
  return true;
}

async function processOcrFrame(dataUrl, mode) {
  if (ocrBusy || !active) return;
  ocrBusy = true;
  try {
    const worker = await ensureOcr();
    await worker.setParameters({ tessedit_pageseg_mode: mode === 'subtitles' ? '6' : '3' });
    const f = await prepareFrame(dataUrl, mode);
    const { data } = await worker.recognize(f.canvas);
    if (!active) return;
    const lines = (data.lines || [])
      .map(l => ({ text: (l.text || '').replace(/\s+/g, ' ').trim(), conf: l.confidence, bbox: l.bbox }))
      .filter(l => goodLine(l.text, l.conf))
      .slice(0, 14);
    if (!lines.length) return;
    const joinedNorm = norm(lines.map(l => l.text).join(' '));
    if (joinedNorm === lastOcrNorm) return;
    lastOcrNorm = joinedNorm;
    const joined = lines.map(l => l.text).join('\n');
    const translated = await translateText(joined, 'en');
    if (!active) return;
    const itLines = translated.split('\n');
    const items = lines.map((l, i) => ({
      x: (f.sx + (l.bbox.x0 / f.cw) * f.sw) / f.W,
      y: (f.sy + (l.bbox.y0 / f.ch) * f.sh) / f.H,
      w: ((l.bbox.x1 - l.bbox.x0) / f.cw * f.sw) / f.W,
      h: ((l.bbox.y1 - l.bbox.y0) / f.ch * f.sh) / f.H,
      text: (itLines[i] || '').trim() || l.text,
      original: l.text
    })).filter(it => it.text);
    send({ type: 'textOverlay', items, mode });
    send({ type: 'status', status: 'In ascolto: voci e testi in traduzione' });
    if (settings.readTexts && settings.voice !== false) {
      const spoken = lines.map(l => l.text).join('. ');
      if (!seenRecently(spoken)) {
        send({ type: 'speak', text: translated.replace(/\n/g, '. '), rate: settings.rate || 1.12 });
      }
    }
  } catch (e) {
    send({ type: 'status', status: 'Lettura testi: ' + (e.message || e) });
  } finally { ocrBusy = false; }
}

async function startAll(streamId, newSettings) {
  stopAll();
  settings = newSettings || {};
  recent = []; lastOcrNorm = '';
  if (settings.source === 'mic') {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } else {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } },
      video: false
    });
    // La cattura silenzia la scheda: rimanda l audio del gioco alle casse
    audioCtx = new AudioContext();
    const src = audioCtx.createMediaStreamSource(stream);
    gainNode = audioCtx.createGain(); gainNode.gain.value = 1;
    src.connect(gainNode); gainNode.connect(audioCtx.destination);
    if (audioCtx.state === 'suspended') await audioCtx.resume().catch(() => {});
  }
  active = true;
  if (settings.voice !== false || settings.subtitles !== false) startRecognition();
  if (settings.textMode && settings.textMode !== 'off') ensureOcr().catch(e => send({ type: 'status', status: 'Lettura testi non pronta: ' + e.message }));
}

function stopAll() {
  active = false;
  if (restartTimer) clearTimeout(restartTimer);
  if (recognition) { try { recognition.onend = null; recognition.abort(); } catch (e) {} recognition = null; }
  if (recClone) { try { recClone.stop(); } catch (e) {} recClone = null; }
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; gainNode = null; }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.target !== 'offscreen') return;
  (async () => {
    try {
      if (msg.type === 'start') { await startAll(msg.streamId, msg.settings); sendResponse({ ok: true }); }
      else if (msg.type === 'stop') { stopAll(); sendResponse({ ok: true }); }
      else if (msg.type === 'duck') {
        if (gainNode && audioCtx) {
          const target = (msg.on && settings.duck !== false) ? 0.22 : 1;
          gainNode.gain.cancelScheduledValues(audioCtx.currentTime);
          gainNode.gain.linearRampToValueAtTime(target, audioCtx.currentTime + 0.15);
        }
        sendResponse({ ok: true });
      }
      else if (msg.type === 'ocrFrame') { processOcrFrame(msg.dataUrl, msg.textMode); sendResponse({ ok: true }); }
      else sendResponse({ ok: false });
    } catch (e) { sendResponse({ ok: false, error: e.message || String(e) }); }
  })();
  return true;
});
