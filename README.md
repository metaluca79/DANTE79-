# 🎮 DANTE79

**DANTE79 traduce in italiano le voci e i testi dei giochi in streaming.**

Estensione gratuita e open source per **Brave / Chrome** che traduce in italiano le voci e i testi a schermo dei giochi in streaming (per esempio Xbox Cloud Gaming, Amazon Luna, GeForce NOW) aperti in una scheda del browser.

## Cosa fa

- Ascolta l'audio della scheda del gioco e riconosce le voci (inglese e altre lingue selezionabili).
- Traduce le frasi in italiano e le legge con una **voce italiana**.
- Può mostrare **sottotitoli italiani** a schermo.
- Legge i testi a schermo con OCR locale (sottotitoli, menu; schermata completa o solo banda sottotitoli) e mostra la traduzione sopra i testi originali.
- **Solo voce, senza sottotitoli:** attiva «Voce italiana che legge la traduzione» e disattiva «Sottotitoli italiani a schermo».
- Abbassa l'audio del gioco mentre la voce italiana parla; velocità della voce regolabile.

## Installazione (Brave / Chrome)

1. Scarica questo progetto (pulsante verde **Code → Download ZIP** su GitHub) ed estrai lo ZIP.
2. In Brave apri `brave://extensions` (in Chrome: `chrome://extensions`).
3. Attiva **Modalità sviluppatore** (in alto a destra).
4. Clicca **Carica estensione non pacchettizzata** e scegli la cartella `dante79` (quella che contiene `manifest.json`).
5. Fissa l'icona dell'estensione nella barra del browser.

## Modello vocale inglese di Brave (una sola volta)

Per riconoscere le voci in inglese serve il modello di riconoscimento vocale sul dispositivo di Brave (circa 636–700 MB, scaricalo con una connessione veloce):

1. Apri `brave://settings/privacy`.
2. Cerca **On-device speech recognition**: seleziona **English** oppure attiva l'interruttore, se la tua versione mostra solo quello.
3. Se la voce non c'è, apri `brave://flags/#brave-on-device-speech-recognition`, imposta **Enabled**, clicca **Relaunch** e ripeti dal punto 1.
4. Controllo download finito: `brave://components` → «Brave On-Device Speech Models» con versione diversa da `0.0.0.0`.
5. Nell'estensione, se compare **«Scarica modello inglese Brave»**, cliccalo e aspetta la conferma «Modello inglese scaricato e pronto».

In Chrome il riconoscimento vocale usa il servizio del browser e può richiedere connessione; Brave con modello sul dispositivo è la configurazione consigliata e testata.

## Uso

1. Apri il gioco in streaming nel browser, con audio del gioco in inglese.
2. Clicca l'icona dell'estensione → **▶ Avvia traduzione**.
3. Chiudi la finestrella cliccando sul gioco, poi metti lo schermo intero (pulsante del servizio o `F11`).
4. Per fermare: icona dell'estensione → **⏹ Ferma traduzione**.

## Limiti noti

- **Ritardo di qualche secondo:** l'estensione deve prima ascoltare la frase, riconoscerla, tradurla e leggerla. La voce italiana **non è perfettamente sincronizzata** con le labbra o con la scena: è un limite normale di questo approccio.
- **Sottotitoli del gioco:** l'estensione non può spegnerli. Se vuoi solo la voce italiana, spegni i sottotitoli **nelle impostazioni del gioco** e disattiva «Sottotitoli italiani a schermo» nell'estensione.
- Musica forte, esplosioni e voci sovrapposte possono confondere il riconoscimento.
- La modalità «Schermata completa» legge menu e testi ovunque ma è più lenta; «Solo banda sottotitoli» è più veloce.
- Funziona solo con giochi aperti in una scheda del browser, non con giochi installati sul PC.
- La traduzione delle frasi usa servizi gratuiti online (serve connessione); riconoscimento vocale Brave e OCR dei testi avvengono sul PC.

## Aiutaci a migliorarla

Contributi benvenuti! Vedi [CONTRIBUTING.md](CONTRIBUTING.md). Problemi aperti principali: ridurre il ritardo e migliorare la sincronizzazione, nascondere meglio i sottotitoli, migliorare l'OCR dei testi.

## Licenza

[MIT](LICENSE) per il codice di questo progetto. Le librerie di terze parti in `dante79/vendor/` (Tesseract.js e dati OCR) restano sotto le rispettive licenze.

---

# 🎮 DANTE79 (English)

**DANTE79 translates voices and on-screen text of streamed games into Italian.**

Free, open-source **Brave / Chrome** extension that translates voices and on-screen text of cloud-streamed games (e.g. Xbox Cloud Gaming, Amazon Luna, GeForce NOW) running in a browser tab into Italian.


## What it does

- Captures the game tab's audio and recognizes speech (English and other selectable languages).
- Translates sentences into Italian and reads them aloud with an **Italian voice**.
- Can show **Italian subtitles** on screen.
- Reads on-screen text with local OCR (subtitles, menus; full screen or subtitle band only) and overlays the translation.
- **Voice only, no subtitles:** enable “Voce italiana che legge la traduzione” (Italian voice) and disable “Sottotitoli italiani a schermo” (Italian subtitles).
- Lowers game audio while the Italian voice speaks; adjustable voice speed.

## Installation (Brave / Chrome)

1. Download this project (green **Code → Download ZIP** button on GitHub) and unzip it.
2. In Brave open `brave://extensions` (in Chrome: `chrome://extensions`).
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the `dante79` folder (the one containing `manifest.json`).
5. Pin the extension icon to the browser toolbar.

## Brave English speech model (one time)

English speech recognition needs Brave's on-device speech model (about 636–700 MB; download it on a fast connection):

1. Open `brave://settings/privacy`.
2. Find **On-device speech recognition**: select **English**, or enable the toggle if that is all your version shows.
3. If the setting is missing, open `brave://flags/#brave-on-device-speech-recognition`, set **Enabled**, click **Relaunch**, then repeat from step 1.
4. Check the download finished: `brave://components` → “Brave On-Device Speech Models” with a version other than `0.0.0.0`.
5. In the extension, if a **“Scarica modello inglese Brave”** (Download Brave English model) button appears, click it and wait for the “model ready” confirmation.

In Chrome, speech recognition uses the browser's service and may need a connection; Brave with the on-device model is the recommended, tested setup.

## Usage

1. Open the streamed game in the browser, with game audio in English.
2. Click the extension icon → **▶ Avvia traduzione** (Start translation).
3. Close the popup by clicking the game, then go full screen (service button or `F11`).
4. To stop: extension icon → **⏹ Ferma traduzione** (Stop translation).

## Known limitations

- **A few seconds of delay:** the extension must listen, recognize, translate, then speak. The Italian voice is **not perfectly lip-synced** with the scene; this is a normal limitation of this approach.
- **In-game subtitles:** the extension cannot turn them off. For voice only, disable subtitles **in the game's own settings** and turn off Italian subtitles in the extension.
- Loud music, explosions and overlapping voices can confuse recognition.
- “Full screen” OCR reads menus and text everywhere but is slower; “subtitle band only” is faster.
- Works only with games running in a browser tab, not with locally installed games.
- Sentence translation uses free online services (connection required); Brave speech recognition and text OCR run locally.

## Help improve it

Contributions welcome! See [CONTRIBUTING.md](CONTRIBUTING.md). Main open problems: reducing delay and improving synchronization, hiding subtitles better, improving text OCR.

## License

[MIT](LICENSE) for this project's code. Third-party libraries in `dante79/vendor/` (Tesseract.js and OCR data) remain under their respective licenses.
