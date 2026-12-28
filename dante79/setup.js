const msg = (t) => { document.getElementById('msg').textContent = t; };

document.getElementById('installModel').addEventListener('click', async () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || typeof SR.install !== 'function') {
    msg('Questo Brave non permette il download da qui. Segui i passi manuali sopra: brave://settings/privacy → On-device speech recognition → English.');
    return;
  }
  try {
    msg('Controllo il modello inglese...');
    const status = await SR.available({ langs: ['en-US'], processLocally: true });
    if (status === 'available') { msg('✅ Modello inglese già pronto. Puoi giocare!'); return; }
    msg('Brave sta chiedendo il download del modello (circa 700 MB): premi Consenti/Allow se compare la richiesta, poi aspetta la fine del download.');
    const ok = await SR.install({ langs: ['en-US'], processLocally: true });
    msg(ok ? '✅ Modello inglese scaricato e pronto.' : 'Download non completato: segui i passi manuali sopra in brave://settings/privacy.');
  } catch (e) {
    msg('Non riuscito da qui (' + e.message + '). Segui i passi manuali sopra: brave://settings/privacy → On-device speech recognition → English.');
  }
});

document.getElementById('testVoice').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'testVoice' }).catch(() => {});
  msg('Se senti la frase in italiano, la voce è pronta.');
});

document.getElementById('micPerm').addEventListener('click', async () => {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true });
    s.getTracks().forEach(t => t.stop());
    msg('✅ Microfono consentito.');
  } catch (e) { msg('Microfono non consentito: ' + e.message); }
});
