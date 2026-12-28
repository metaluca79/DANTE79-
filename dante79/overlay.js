// Overlay a schermo intero: sottotitoli tradotti + testi tradotti sopra gli originali
(function () {
  if (window.__dante79Overlay) return;
  window.__dante79Overlay = true;

  const layer = document.createElement('div');
  layer.id = 'dante79-layer';
  layer.style.cssText = 'position:fixed;inset:0;z-index:2147483646;pointer-events:none;font-family:Arial,Helvetica,sans-serif;';

  const sub = document.createElement('div');
  sub.style.cssText = 'position:absolute;left:50%;bottom:4%;transform:translateX(-50%);max-width:88%;' +
    'background:rgba(24,4,48,.86);border:2px solid #8b5cf6;border-radius:14px;padding:10px 18px;' +
    'text-align:center;display:none;box-shadow:0 4px 24px rgba(0,0,0,.6);';
  const subIt = document.createElement('div');
  subIt.style.cssText = 'color:#fff;font-size:clamp(18px,2.6vw,30px);font-weight:700;line-height:1.25;';
  const subEn = document.createElement('div');
  subEn.style.cssText = 'color:#cdbcf5;font-size:clamp(12px,1.5vw,17px);line-height:1.25;margin-top:3px;';
  sub.appendChild(subIt); sub.appendChild(subEn);
  layer.appendChild(sub);
  function attach() {
    (document.fullscreenElement || document.documentElement).appendChild(layer);
  }
  attach();
  document.addEventListener('fullscreenchange', attach);

  let subTimer = null, textTimer = null;
  function showSubtitle(translated, original, interim) {
    if (interim) {
      if (sub.style.display === 'block' && subIt.textContent) { subEn.textContent = original; return; }
      subIt.textContent = ''; subEn.textContent = original;
    } else {
      subIt.textContent = translated || '';
      subEn.textContent = original || '';
    }
    sub.style.display = (subIt.textContent || subEn.textContent) ? 'block' : 'none';
    clearTimeout(subTimer);
    subTimer = setTimeout(() => { sub.style.display = 'none'; }, interim ? 4000 : 8000);
  }

  function showTextOverlay(items) {
    layer.querySelectorAll('.tg-text').forEach(e => e.remove());
    (items || []).forEach(it => {
      const box = document.createElement('div');
      box.className = 'tg-text';
      const fs = Math.max(13, Math.min(30, it.h * window.innerHeight * 0.92));
      box.style.cssText = 'position:absolute;background:rgba(24,4,48,.88);border:1.5px solid #8b5cf6;' +
        'border-radius:8px;padding:2px 8px;color:#fff;font-weight:700;line-height:1.2;' +
        'left:' + (it.x * 100) + '%;top:' + (it.y * 100) + '%;' +
        'min-width:' + (it.w * 100) + '%;max-width:92%;font-size:' + fs + 'px;';
      box.textContent = it.text;
      layer.appendChild(box);
    });
    clearTimeout(textTimer);
    textTimer = setTimeout(() => layer.querySelectorAll('.tg-text').forEach(e => e.remove()), 7000);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'subtitle') showSubtitle(msg.translated, msg.original, msg.interim);
    else if (msg.type === 'textOverlay') showTextOverlay(msg.items);
    else if (msg.type === 'clearSubtitle') {
      sub.style.display = 'none';
      layer.querySelectorAll('.tg-text').forEach(e => e.remove());
    }
  });
})();
