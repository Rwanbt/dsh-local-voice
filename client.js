window.__ModuleLoader__.load({
  id: '@local/dsh-voice',
  factory(require) {
    const React = require('react');
    const {
      useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore,
    } = React;
    const h = React.createElement;
    const NS = 'local-voice';
    const PREFIX = 'dshlv';

    const en = {
      dictate: 'Dictate with Parakeet', start: 'Start recording', stop: 'Stop and transcribe', cancel: 'Cancel',
      requesting: 'Requesting microphone…', recording: 'Recording…', transcribing: 'Transcribing…', liveTranscription: 'Live transcription', streamingFallback: 'Live preview is unavailable; final transcription will still work.', captureMode: 'Capture mode', captureWorklet: 'AudioWorklet', captureScript: 'WebView-compatible PCM', captureRecorder: 'MediaRecorder previews',
      insert: 'Insert text', retry: 'Retry', empty: 'No speech was recognized.', failed: 'Voice operation failed.',
      conflict: 'The draft changed. Keep the transcript and insert it at the current cursor.', previewConflict: 'The draft changed. Live preview stopped; the final transcript will not overwrite your edits.', previewCleanup: 'The provisional text changed and could not be removed safely. Edit or remove it manually, then confirm.', cleanupDone: 'I cleaned the text', previewSelection: 'Place the cursor without selecting text to see the live transcript. Stop will still replace the selection.',
      permission: 'Microphone permission was denied.', unavailable: 'Microphone capture is unavailable.',
      interrupted: 'Microphone capture was interrupted.', setup: 'Configure the local voice models in Plugins.',
      autoRead: 'Read answers aloud', autoReadShort: 'Auto', autoReadOn: 'Automatic read-aloud is on', autoReadOff: 'Automatic read-aloud is off',
      speak: 'Read this answer aloud', speaking: 'Preparing speech…', playing: 'Reading aloud…', stopReading: 'Stop reading', playbackFailed: 'Playback failed. Tap to retry.',
      autoDevice: 'Automatic read-aloud on this device',
      settings: 'Local voice', status: 'Engine status', stt: 'Speech to text', tts: 'Text to speech',
      ready: 'Ready', installed: 'Engine installed', unavailable: 'Unavailable', language: 'Speech language', sttLanguage: 'Recognition language', ttsLanguage: 'Synthesis language', ttsVoice: 'Voice', defaultVoice: 'Default voice', voiceDescription: 'Voice description', voicesForLanguage: 'Voices for {language}', refreshVoices: 'Refresh voices', loadingVoices: 'Loading voices…', voiceListFailed: 'Unable to load the voice catalog.', test: 'Test speech',
      testPlaceholder: 'Text to synthesize', model: 'Model', licenseNote: 'Phonon 40m multilingual weights are CC BY-NC 4.0: non-commercial use only.',
      firstDownload: 'First use downloads the model from Hugging Face and requires accepted terms plus HF_TOKEN or a saved login.',
      loadModel: 'Load Parakeet model', preparing: 'Loading model…', loadFailed: 'Model loading failed. Check the directory and retry.', retry: 'Retry', setupHint: 'Set parakeetModelDirectory in the bundle configuration, then load the model.',
      acceptTerms: 'Accept the Phonon 40m multilingual terms on Hugging Face', hfToken: 'Hugging Face token', hfTokenPlaceholder: 'hf_…', saveToken: 'Verify and save token', savingToken: 'Verifying…', tokenSaved: 'Hugging Face token saved for {account}.', tokenInvalid: 'Hugging Face rejected the token or verification is unavailable.',
      testStt: 'Test speech recognition', testingStt: 'Speak for 3 seconds…', sttTestOk: 'Transcript: {text}', sttTestEmpty: 'No speech recognized. Check the microphone and try again.', sttTestFailed: 'Speech recognition test failed.',
      quickStart: 'Quick start', quickStartHint: 'Install the local models and verify voice input in a few guided steps.', guidedSetup: 'Run guided setup', setupParakeet: 'Install Parakeet model', setupPhonon: 'Prepare Phonon', setupReady: 'Ready', setupInstalling: 'In progress', setupMissing: 'Not installed', setupFailed: 'Failed', setupAuthRequired: 'Hugging Face token required', quickStartTokenNeeded: 'Parakeet is ready. Save a Hugging Face token to continue with Phonon 40m.', platform: 'Platform', executable: 'Executable', lastError: 'Last error', guidedRunning: 'Setup in progress…', cancelSetup: 'Cancel setup', cancelTest: 'Cancel test', testingSpeech: 'Preparing speech…', platformUnsupported: 'No Parakeet executable is available for this platform. Install a compatible sidecar or set parakeetExecutable.',
      modelMissing: 'The Parakeet model is missing. Open Local voice settings to configure it.', modelAuthRequired: 'Phonon 40m requires Hugging Face authentication. Accept the model terms, then run hf auth login or set HF_TOKEN for DSH.', engineUnavailable: 'The selected speech engine is unavailable.', tooLarge: 'The recording or text exceeds the configured limit.', invalidAudio: 'The recorded audio is invalid. Please retry.', cancelled: 'The voice operation was cancelled.', statusFailed: 'Voice status could not be refreshed.',
    };
    const fr = {
      dictate: 'Dicter avec Parakeet', start: 'Commencer l’enregistrement', stop: 'Arrêter et transcrire', cancel: 'Annuler',
      requesting: 'Demande du microphone…', recording: 'Enregistrement…', transcribing: 'Transcription…', liveTranscription: 'Transcription en temps réel', streamingFallback: 'L’aperçu en temps réel est indisponible ; la transcription finale restera disponible.', captureMode: 'Mode de capture', captureWorklet: 'AudioWorklet', captureScript: 'PCM compatible WebView', captureRecorder: 'Aperçus MediaRecorder',
      insert: 'Insérer le texte', retry: 'Réessayer', empty: 'Aucune parole reconnue.', failed: 'L’opération vocale a échoué.',
      conflict: 'Le brouillon a changé. Conservez la transcription et insérez-la au curseur actuel.', previewConflict: 'Le brouillon a changé. L’aperçu temps réel s’arrête ; la transcription finale n’écrasera pas vos modifications.', previewCleanup: 'Le texte provisoire a changé et n’a pas pu être supprimé sans risque. Modifiez-le ou supprimez-le manuellement, puis confirmez.', cleanupDone: 'J’ai nettoyé le texte', previewSelection: 'Placez le curseur sans sélectionner de texte pour voir la transcription en temps réel. Stop remplacera tout de même la sélection.',
      permission: 'L’autorisation du microphone a été refusée.', unavailable: 'La capture du microphone est indisponible.',
      interrupted: 'La capture du microphone a été interrompue.', setup: 'Configurez les modèles vocaux locaux dans Plugins.',
      autoRead: 'Lire les réponses à voix haute', autoReadShort: 'Auto', autoReadOn: 'La lecture automatique est activée', autoReadOff: 'La lecture automatique est désactivée',
      speak: 'Lire cette réponse à voix haute', speaking: 'Préparation de la parole…', playing: 'Lecture en cours…', stopReading: 'Arrêter la lecture', playbackFailed: 'La lecture a échoué. Appuyez pour réessayer.',
      autoDevice: 'Lecture automatique sur cet appareil',
      settings: 'Voix locale', status: 'État des moteurs', stt: 'Reconnaissance vocale', tts: 'Synthèse vocale',
      ready: 'Prêt', installed: 'Moteur installé', unavailable: 'Indisponible', language: 'Langue de synthèse', sttLanguage: 'Langue de reconnaissance', ttsLanguage: 'Langue de synthèse', ttsVoice: 'Voix', defaultVoice: 'Voix par défaut', voiceDescription: 'Description de la voix', voicesForLanguage: 'Voix pour {language}', refreshVoices: 'Actualiser les voix', loadingVoices: 'Chargement des voix…', voiceListFailed: 'Impossible de charger le catalogue de voix.', test: 'Tester la voix',
      testPlaceholder: 'Texte à synthétiser', model: 'Modèle', licenseNote: 'Les poids Phonon 40m multilingue sont sous licence CC BY-NC 4.0 : usage non commercial uniquement.',
      firstDownload: 'La première utilisation télécharge le modèle depuis Hugging Face et exige l’acceptation des conditions ainsi que HF_TOKEN ou une session enregistrée.',
      loadModel: 'Charger le modèle Parakeet', preparing: 'Chargement du modèle…', loadFailed: 'Le chargement du modèle a échoué. Vérifiez le dossier et réessayez.', retry: 'Réessayer', setupHint: 'Définissez parakeetModelDirectory dans la configuration du bundle, puis chargez le modèle.',
      acceptTerms: 'Accepter les conditions Phonon 40m multilingue sur Hugging Face', hfToken: 'Token Hugging Face', hfTokenPlaceholder: 'hf_…', saveToken: 'Vérifier et enregistrer', savingToken: 'Vérification…', tokenSaved: 'Token Hugging Face enregistré pour {account}.', tokenInvalid: 'Hugging Face a refusé le token ou la vérification est indisponible.',
      testStt: 'Tester la reconnaissance vocale', testingStt: 'Parlez pendant 3 secondes…', sttTestOk: 'Transcription : {text}', sttTestEmpty: 'Aucune parole reconnue. Vérifiez le microphone et réessayez.', sttTestFailed: 'Le test de reconnaissance vocale a échoué.',
      quickStart: 'Démarrage rapide', quickStartHint: 'Installez les modèles locaux et vérifiez la voix en quelques étapes guidées.', guidedSetup: 'Lancer l’installation guidée', setupParakeet: 'Installer le modèle Parakeet', setupPhonon: 'Préparer Phonon', setupReady: 'Prêt', setupInstalling: 'En cours', setupMissing: 'Non installé', setupFailed: 'Échec', setupAuthRequired: 'Token Hugging Face requis', quickStartTokenNeeded: 'Parakeet est prêt. Enregistrez un token Hugging Face pour continuer avec Phonon 40m.', platform: 'Plateforme', executable: 'Exécutable', lastError: 'Dernière erreur', guidedRunning: 'Installation en cours…', cancelSetup: 'Annuler l’installation', cancelTest: 'Annuler le test', testingSpeech: 'Préparation de la parole…', platformUnsupported: 'Aucun exécutable Parakeet n’est disponible pour cette plateforme. Installez un sidecar compatible ou définissez parakeetExecutable.',
      modelMissing: 'Le modèle Parakeet est absent. Ouvrez les réglages Voix locale pour le configurer.', modelAuthRequired: 'Phonon 40m exige une authentification Hugging Face. Acceptez les conditions du modèle, puis exécutez hf auth login ou définissez HF_TOKEN pour DSH.', engineUnavailable: 'Le moteur vocal sélectionné est indisponible.', tooLarge: 'L’enregistrement ou le texte dépasse la limite configurée.', invalidAudio: 'L’audio enregistré est invalide. Veuillez réessayer.', cancelled: 'L’opération vocale a été annulée.', statusFailed: 'Impossible d’actualiser l’état vocal.',
    };

    function createStore(initial) {
      let state = initial;
      const listeners = new Set();
      return {
        getSnapshot: () => state,
        set(next) {
          state = next;
          for (const listener of listeners) listener();
        },
        subscribe(listener) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }

    function useStore(store, selector = value => value) {
      return useSyncExternalStore(store.subscribe, () => selector(store.getSnapshot()), () => selector(store.getSnapshot()));
    }

    function preference(key, fallback) {
      try {
        const value = localStorage.getItem(`dsh-local-voice:${key}`);
        return value === null ? fallback : value;
      } catch { return fallback; }
    }

    function savePreference(key, value) {
      try { localStorage.setItem(`dsh-local-voice:${key}`, value); } catch { /* private mode may refuse storage */ }
    }

    function deviceKey() {
      const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
      const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
      return /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent || '') || coarse ? 'mobile' : 'desktop';
    }

    function voiceForLanguage(voices, language, selectedVoice) {
      const selected = voices.find(voice => voice.id === selectedVoice);
      if (selected?.language === language) return selectedVoice;
      return voices.find(voice => voice.language === language)?.id ?? 'default';
    }

    function icon(name, size = 18) {
      const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
      if (name === 'mic') return h('svg', common,
        h('rect', { x: 9, y: 2.5, width: 6, height: 12, rx: 3 }),
        h('path', { d: 'M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7' }));
      if (name === 'stop') return h('svg', common, h('rect', { x: 6.5, y: 6.5, width: 11, height: 11, rx: 2, fill: 'currentColor', stroke: 'none' }));
      if (name === 'close') return h('svg', common, h('path', { d: 'M6 6l12 12M18 6L6 18' }));
      if (name === 'speaker') return h('svg', common,
        h('path', { d: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z' }),
        h('path', { d: 'M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11' }));
      if (name === 'speaker-auto') return h('svg', common,
        h('path', { d: 'M3 9.5h3.5L11 5.5v13l-4.5-4H3z' }),
        h('path', { d: 'M14.5 9a4.5 4.5 0 0 1 0 6' }),
        h('text', { x: 18.5, y: 8.5, fill: 'currentColor', stroke: 'none', fontSize: 7, fontWeight: 700, textAnchor: 'middle' }, 'A'));
      if (name === 'spinner') return h('svg', { ...common, className: `${PREFIX}-spin` }, h('path', { d: 'M12 3a9 9 0 1 0 9 9' }));
      return h('svg', common, h('circle', { cx: 12, cy: 12, r: 8 }));
    }

    const CSS = `
.${PREFIX}-row{display:flex;align-items:center;gap:8px;width:100%;min-width:0;min-height:34px}
.${PREFIX}-button{display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;flex:none}
.${PREFIX}-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.${PREFIX}-button:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.${PREFIX}-button:disabled{opacity:.45;cursor:not-allowed}
.${PREFIX}-button[aria-pressed='true']{background:var(--dsw-alias-interactive-bg-hover-solid);color:var(--dsw-alias-state-business-primary)}
.${PREFIX}-message{display:flex;align-items:center;gap:8px;flex:1;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.${PREFIX}-message.${PREFIX}-feedback,.${PREFIX}-message.${PREFIX}-preview{white-space:pre-wrap;overflow:visible;text-overflow:clip;line-height:1.45;max-height:96px;overflow-y:auto}
.${PREFIX}-auto-label{font-size:11px;color:var(--dsw-alias-label-tertiary);flex:none}
.${PREFIX}-callout{padding:10px 12px;border-radius:8px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);line-height:1.5}
.${PREFIX}-setup-step{display:grid;gap:8px;padding:10px 0;border-bottom:0.5px solid var(--dsw-alias-border-l1)}
.${PREFIX}-setup-step:last-of-type{border-bottom:0}
.${PREFIX}-progress{width:100%;height:6px;accent-color:var(--dsw-alias-state-business-primary)}
.${PREFIX}-error{color:var(--dsw-alias-state-error-primary)}
.${PREFIX}-inline{padding:0 10px;width:auto;min-width:32px;font:inherit;font-size:12px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px}
.${PREFIX}-read-button{width:32px;min-height:32px;padding:0;gap:0;border:0;border-radius:8px}
.${PREFIX}-card{display:grid;gap:14px;padding:16px;margin:12px 0;border:0.5px solid var(--dsw-alias-border-l1);border-radius:10px;font-size:13px;color:var(--dsw-alias-label-primary)}
.${PREFIX}-card h3{margin:0;font-size:14px}
.${PREFIX}-status{display:grid;grid-template-columns:120px minmax(0,1fr);gap:8px 12px}
.${PREFIX}-status dt{color:var(--dsw-alias-label-tertiary)}
.${PREFIX}-status dd{margin:0;min-width:0;overflow-wrap:anywhere}
.${PREFIX}-field{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.${PREFIX}-field input{min-width:0;flex:1;border:0.5px solid var(--dsw-alias-border-l1);border-radius:10px;padding:9px 11px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-module-platform,transparent));color:var(--dsw-alias-label-primary,inherit);font:inherit}
.${PREFIX}-field select{min-width:180px;max-width:100%;appearance:none;border:0.5px solid var(--dsw-alias-border-l1);border-radius:10px;padding:9px 34px 9px 12px;background-color:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-module-platform,#202124));background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 16px) 50%,calc(100% - 11px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat;color:var(--dsw-alias-label-primary,inherit);font:inherit;cursor:pointer;color-scheme:inherit}
.${PREFIX}-field select:hover:not(:disabled){border-color:var(--dsw-alias-border-l2,var(--dsw-alias-border-l1))}
.${PREFIX}-field select:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}
.${PREFIX}-field select:disabled{opacity:.5;cursor:not-allowed}
.${PREFIX}-field select option,.${PREFIX}-field select optgroup{background-color:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-module-platform,#202124));color:var(--dsw-alias-label-primary,inherit)}
.${PREFIX}-note{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.5}
.${PREFIX}-spin{animation:dshlv-spin .9s linear infinite}
@keyframes dshlv-spin{to{transform:rotate(360deg)}}
@media(max-width:480px){.${PREFIX}-status{grid-template-columns:minmax(0,1fr);gap:4px}.${PREFIX}-status dd{margin-bottom:8px}}
@media(prefers-reduced-motion:reduce){.${PREFIX}-spin{animation:none}}
`;

    function encodeWave(samples) {
      const bytes = new Uint8Array(44 + samples.length * 2);
      const view = new DataView(bytes.buffer);
      const text = (at, value) => { for (let index = 0; index < value.length; index++) bytes[at + index] = value.charCodeAt(index); };
      text(0, 'RIFF'); view.setUint32(4, bytes.length - 8, true); text(8, 'WAVE'); text(12, 'fmt ');
      view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
      view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true);
      view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, samples.length * 2, true);
      for (let index = 0; index < samples.length; index++) {
        const sample = Math.max(-1, Math.min(1, samples[index]));
        view.setInt16(44 + index * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
      }
      return bytes;
    }

    class PcmResampler {
      constructor(rate) {
        this.ratio = rate / 16000;
        this.position = 0;
        this.received = 0;
        this.taps = 63;
        this.ring = new Float32Array(512);
        this.coefficients = new Float32Array(this.taps);
        this.buffer = new Int16Array(1600);
        this.offset = 0;
        if (this.ratio <= 1.0001) {
          this.coefficients[0] = 1;
        } else {
          const cutoff = Math.min(0.225, 8000 / rate);
          const center = (this.taps - 1) / 2;
          let gain = 0;
          for (let tap = 0; tap < this.taps; tap++) {
            const x = tap - center;
            const sinc = x === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x);
            const window = 0.54 - 0.46 * Math.cos(2 * Math.PI * tap / (this.taps - 1));
            this.coefficients[tap] = sinc * window;
            gain += this.coefficients[tap];
          }
          for (let tap = 0; tap < this.taps; tap++) this.coefficients[tap] /= gain;
        }
      }
      sample(index) {
        if (index < 0) return 0;
        return this.ring[index % this.ring.length] || 0;
      }
      filtered(index) {
        let value = 0;
        for (let tap = 0; tap < this.taps; tap++) value += this.coefficients[tap] * this.sample(index - tap);
        return value;
      }
      drain(final, emit) {
        while (Math.floor(this.position) < this.received && (final || Math.floor(this.position) + 1 < this.received)) {
          const at = Math.floor(this.position);
          const fraction = this.position - at;
          const left = this.filtered(at);
          const right = final && at + 1 >= this.received ? left : this.filtered(at + 1);
          const value = left + (right - left) * fraction;
          this.buffer[this.offset++] = Number.isFinite(value)
            ? Math.max(-32768, Math.min(32767, Math.round(value * (value < 0 ? 32768 : 32767)))) : 0;
          this.position += this.ratio;
          if (this.offset === this.buffer.length) {
            emit(this.buffer);
            this.buffer = new Int16Array(1600);
            this.offset = 0;
          }
        }
      }
      push(input, emit) {
        if (!input) return;
        const batch = Math.max(1, this.ring.length - this.taps - 1);
        let at = 0;
        while (at < input.length) {
          const count = Math.min(batch, input.length - at);
          for (let index = 0; index < count; index++) {
            this.ring[this.received % this.ring.length] = input[at + index];
            this.received += 1;
          }
          at += count;
          this.drain(false, emit);
        }
      }
      finish(emit) {
        this.drain(true, emit);
        if (this.offset > 0) emit(this.buffer.subarray(0, this.offset));
        this.buffer = new Int16Array(1600);
        this.offset = 0;
      }
    }

    const PCM_WORKLET_BODY = `
      class PcmProcessor extends AudioWorkletProcessor {
        constructor() {
          super();
          this.resampler = new PcmResampler(sampleRate);
          this.flushing = false;
          this.port.onmessage = event => {
            if (!event.data || event.data.type !== 'flush') return;
            this.flushing = true;
            this.resampler.finish(samples => this.emit(samples));
            this.port.postMessage({ type: 'flushed' });
          };
        }
        emit(samples) {
          this.port.postMessage({ type: 'pcm', buffer: samples.buffer, length: samples.length }, [samples.buffer]);
        }
        process(inputs) {
          if (this.flushing) return true;
          const input = inputs[0] && inputs[0][0];
          if (input) this.resampler.push(input, samples => this.emit(samples));
          return true;
        }
      }
      registerProcessor('dsh-local-voice-pcm', PcmProcessor);
    `;
    const PCM_WORKLET = `${PcmResampler.toString()}\n${PCM_WORKLET_BODY}`;

    function encodePcmWave(chunks, maximumSamples = Infinity) {
      let total = 0;
      for (const chunk of chunks) total += Math.min(chunk.length, Math.max(0, maximumSamples - total));
      if (total === 0) throw new Error('empty');
      const bytes = new Uint8Array(44 + total * 2);
      const view = new DataView(bytes.buffer);
      const text = (at, value) => { for (let index = 0; index < value.length; index++) bytes[at + index] = value.charCodeAt(index); };
      text(0, 'RIFF'); view.setUint32(4, bytes.length - 8, true); text(8, 'WAVE'); text(12, 'fmt ');
      view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
      view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true);
      view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, total * 2, true);
      let at = 44;
      for (const chunk of chunks) {
        const count = Math.min(chunk.length, Math.max(0, maximumSamples - (at - 44) / 2));
        for (let index = 0; index < count; index++) { view.setInt16(at, chunk[index], true); at += 2; }
        if (at === bytes.length) break;
      }
      return bytes;
    }

    class Recording {
      constructor(onDispose, onPcm = null, onPcmFailure = null, onModeChange = null) {
        this.onDispose = onDispose;
        this.onPcm = onPcm;
        this.onPcmFailure = onPcmFailure;
        this.onModeChange = onModeChange;
        this.lifetime = new AbortController();
        this.stream = null;
        this.recorder = null;
        this.context = null;
        this.source = null;
        this.worklet = null;
        this.processor = null;
        this.resampler = null;
        this.gain = null;
        this.chunks = [];
        this.pcmChunks = [];
        this.wakeLock = null;
        this.wakeLockRequest = null;
        this.pcmWatchdog = null;
        this.disposal = null;
        this.mode = '';
        this.flushWait = null;
        this.onError = null;
      }
      disconnectGraph() {
        try { this.source?.disconnect(); } catch { /* best effort */ }
        try { this.worklet?.disconnect(); } catch { /* best effort */ }
        try { this.processor?.disconnect(); } catch { /* best effort */ }
        try { this.gain?.disconnect(); } catch { /* best effort */ }
        this.source = null; this.worklet = null; this.processor = null; this.resampler = null; this.gain = null;
      }
      setMode(mode) {
        this.mode = mode;
        try { this.onModeChange?.(mode); } catch { /* mode diagnostics are optional */ }
      }
      acceptPcm(samples) {
        if (this.lifetime.signal.aborted || !(samples instanceof Int16Array) || samples.length === 0) return;
        this.pcmChunks.push(samples);
        clearTimeout(this.pcmWatchdog);
        this.pcmWatchdog = null;
        try { this.onPcm?.(samples); } catch { this.onError?.(new Error('interrupted')); }
      }
      armPcmWatchdog() {
        clearTimeout(this.pcmWatchdog);
        this.pcmWatchdog = setTimeout(() => {
          this.pcmWatchdog = null;
          if (this.lifetime.signal.aborted || this.pcmChunks.length > 0) return;
          try { this.onPcmFailure?.(); } catch { /* capture failure callback owns recovery */ }
        }, 5000);
        this.pcmWatchdog.unref?.();
      }
      async fallbackToScript() {
        if (this.lifetime.signal.aborted || this.mode !== 'worklet' || typeof this.context?.createScriptProcessor !== 'function') return false;
        this.disconnectGraph();
        try {
          this.startScriptProcessor();
          this.armPcmWatchdog();
          return true;
        } catch {
          this.disconnectGraph();
          this.setMode('worklet');
          return false;
        }
      }
      async startWorklet() {
        const blob = new Blob([PCM_WORKLET], { type: 'application/javascript' });
        const url = URL.createObjectURL(blob);
        try { await this.context.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
        this.source = this.context.createMediaStreamSource(this.stream);
        this.worklet = new AudioWorkletNode(this.context, 'dsh-local-voice-pcm');
        this.gain = this.context.createGain();
        this.gain.gain.value = 0;
        this.worklet.port.onmessage = event => {
          if (this.lifetime.signal.aborted) return;
          if (event.data?.type === 'flushed') { this.flushWait?.(); return; }
          if (event.data?.type !== 'pcm' || !(event.data.buffer instanceof ArrayBuffer)) return;
          const length = Number(event.data.length);
          if (!Number.isSafeInteger(length) || length <= 0 || length * 2 > event.data.buffer.byteLength) return;
          const samples = new Int16Array(event.data.buffer, 0, length);
          this.acceptPcm(samples);
        };
        this.worklet.onerror = () => {
          if (this.lifetime.signal.aborted) return;
          void this.fallbackToScript().then(recovered => {
            if (!recovered && !this.lifetime.signal.aborted) this.onPcmFailure?.();
          });
        };
        this.source.connect(this.worklet);
        this.worklet.connect(this.gain);
        this.gain.connect(this.context.destination);
        this.setMode('worklet');
      }
      startScriptProcessor() {
        if (typeof this.context.createScriptProcessor !== 'function') return false;
        this.source = this.context.createMediaStreamSource(this.stream);
        this.processor = this.context.createScriptProcessor(4096, 1, 1);
        this.resampler = new PcmResampler(this.context.sampleRate);
        this.gain = this.context.createGain();
        this.gain.gain.value = 0;
        this.processor.onaudioprocess = event => {
          if (this.lifetime.signal.aborted) return;
          try {
            this.resampler.push(event.inputBuffer.getChannelData(0), samples => this.acceptPcm(samples));
          } catch { this.onPcmFailure?.(); }
        };
        this.source.connect(this.processor);
        this.processor.connect(this.gain);
        this.gain.connect(this.context.destination);
        this.setMode('script');
        return true;
      }
      async start(onError) {
        this.onError = onError;
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unavailable');
        try {
          this.stream = await navigator.mediaDevices?.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false,
          });
        } catch (error) {
          if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') throw new Error('permission');
          if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') throw new Error('unavailable');
          throw error;
        }
        if (!this.stream) throw new Error('unavailable');
        if (this.lifetime.signal.aborted) { this.stream.getTracks().forEach(track => track.stop()); throw new Error('interrupted'); }
        try {
          const Context = window.AudioContext || window.webkitAudioContext;
          if (!Context) throw new Error('unavailable');
          try { this.context = new Context({ sampleRate: 16000 }); } catch { this.context = new Context(); }
          await this.context.resume();
          if (this.onPcm && this.context.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
            try { await this.startWorklet(); } catch { this.disconnectGraph(); }
          }
          if (this.onPcm && this.mode === '') {
            try { this.startScriptProcessor(); } catch { this.disconnectGraph(); }
          }
          if (this.mode === '') {
            if (typeof MediaRecorder === 'undefined') throw new Error('unavailable');
            this.recorder = new MediaRecorder(this.stream);
            this.recorder.ondataavailable = event => { if (!this.lifetime.signal.aborted && event.data.size > 0) this.chunks.push(event.data); };
            this.recorder.onerror = () => onError?.(new Error('interrupted'));
            this.recorder.start(250);
            this.setMode('recorder');
          }
          if (this.mode === 'worklet' || this.mode === 'script') this.armPcmWatchdog();
          for (const track of this.stream.getTracks()) track.addEventListener('ended', () => onError?.(new Error('interrupted')), { once: true });
          const request = navigator.wakeLock?.request('screen');
          if (request) {
            this.wakeLockRequest = Promise.resolve(request).catch(() => null);
            const lock = await this.wakeLockRequest;
            if (this.lifetime.signal.aborted) return;
            this.wakeLock = lock;
            this.wakeLockRequest = null;
          }
          if (this.lifetime.signal.aborted) throw new Error('interrupted');
        } catch (error) { await this.dispose(); throw error; }
      }
      async flushPcm() {
        if (this.mode === 'script') {
          if (this.resampler) this.resampler.finish(samples => this.acceptPcm(samples));
          return true;
        }
        if (!this.worklet) return true;
        return await new Promise(resolve => {
          let settled = false;
          const done = value => { if (settled) return; settled = true; clearTimeout(timer); this.flushWait = null; resolve(value); };
          const timer = setTimeout(() => done(false), 1500);
          this.flushWait = () => done(true);
          try { this.worklet.port.postMessage({ type: 'flush' }); } catch { done(false); }
        });
      }
      async recorderWave(blob, maximumSeconds) {
        const context = this.context;
        if (!context) throw new Error('empty');
        const decoded = await context.decodeAudioData(await blob.arrayBuffer());
        this.lifetime.signal.throwIfAborted();
        const duration = Math.min(decoded.duration, maximumSeconds);
        const offline = new OfflineAudioContext(1, Math.max(1, Math.floor(duration * 16000)), 16000);
        const source = offline.createBufferSource();
        source.buffer = decoded;
        source.connect(offline.destination);
        source.start();
        const rendered = await offline.startRendering();
        this.lifetime.signal.throwIfAborted();
        return encodeWave(rendered.getChannelData(0));
      }
      async preview(maximumSeconds) {
        if (this.mode !== 'recorder' || this.chunks.length === 0 || this.lifetime.signal.aborted) return null;
        const count = this.chunks.length;
        const blob = new Blob(this.chunks, { type: this.recorder?.mimeType || 'audio/webm' });
        try {
          const audio = await this.recorderWave(blob, maximumSeconds);
          if (this.lifetime.signal.aborted) return null;
          return { audio, chunkCount: count };
        } catch (error) {
          if (this.lifetime.signal.aborted) return null;
          throw error;
        }
      }
      async stop(maximumSeconds) {
        const context = this.context;
        if (!context || this.mode === '') throw new Error('empty');
        try {
          if (this.mode === 'worklet' || this.mode === 'script') {
            await this.flushPcm();
            this.disconnectGraph();
            this.stream?.getTracks().forEach(track => track.stop());
            this.lifetime.signal.throwIfAborted();
            return encodePcmWave(this.pcmChunks, Math.max(1, Math.floor(maximumSeconds * 16000)));
          }
          const recorder = this.recorder;
          if (!recorder || recorder.state !== 'recording') throw new Error('empty');
          await new Promise((resolve, reject) => {
            recorder.onstop = () => resolve();
            recorder.onerror = () => reject(new Error('empty'));
            recorder.stop();
          });
          this.stream?.getTracks().forEach(track => track.stop());
          this.lifetime.signal.throwIfAborted();
          const blob = new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size === 0) throw new Error('empty');
          return await this.recorderWave(blob, maximumSeconds);
        } finally { await this.dispose(); }
      }
      dispose() {
        if (this.disposal) return this.disposal;
        this.disposal = (async () => {
          this.lifetime.abort();
          clearTimeout(this.pcmWatchdog);
          this.pcmWatchdog = null;
          this.flushWait?.();
          this.disconnectGraph();
          try { if (this.recorder?.state === 'recording') this.recorder.stop(); } catch { /* best effort */ }
          this.stream?.getTracks().forEach(track => track.stop());
          this.stream = null;
          const request = this.wakeLockRequest;
          this.wakeLockRequest = null;
          const lock = this.wakeLock ?? (request ? await request : null);
          this.wakeLock = null;
          try { await lock?.release(); } catch { /* best effort */ }
          const context = this.context;
          this.context = null;
          try { if (context && context.state !== 'closed') await context.close(); } catch { /* best effort */ }
          this.chunks = [];
          this.pcmChunks = [];
          this.onDispose?.();
        })();
        return this.disposal;
      }
    }

    class StreamingUploader {
      constructor(language, onPartial, onFailure, signal) {
        this.language = language;
        this.onPartial = onPartial;
        this.onFailure = onFailure;
        this.signal = signal;
        this.id = null;
        this.seq = 0;
        this.queue = [];
        this.flushing = null;
        this.failed = null;
        this.active = true;
        this.opening = null;
      }
      push(samples) {
        if (!this.active || this.failed || this.signal.aborted) return;
        this.queue.push(new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength));
        void this.flush();
      }
      takeBody() {
        let length = 0;
        const parts = [];
        while (this.queue.length > 0 && length < 256 * 1024) {
          const first = this.queue[0];
          const count = Math.min(first.length, 256 * 1024 - length);
          parts.push(count === first.length ? first : first.slice(0, count));
          if (count === first.length) this.queue.shift();
          else this.queue[0] = first.slice(count);
          length += count;
        }
        if (parts.length === 1) return parts[0];
        const body = new Uint8Array(length);
        let at = 0;
        for (const part of parts) { body.set(part, at); at += part.length; }
        return body;
      }
      async drain() {
        while (this.queue.length > 0 && !this.failed && !this.signal.aborted) {
          const body = this.takeBody();
          const seq = this.seq++;
          try {
            const response = await voiceFetch(`/api/local-voice/stt/chunk?id=${encodeURIComponent(this.id)}&seq=${seq}`, {
              method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body, signal: this.signal,
            });
            const result = await response.json();
            if (result.type === 'partial' && typeof result.text === 'string' && result.text !== '' && !this.signal.aborted) this.onPartial(result.text);
          } catch (error) {
            if (this.signal.aborted) return;
            this.failed = error;
            this.onFailure?.(error);
            this.cancel();
          }
        }
      }
      flush() {
        if (!this.id || this.failed || !this.active || this.flushing) return this.flushing;
        this.flushing = this.drain().finally(() => {
          this.flushing = null;
          if (this.queue.length > 0 && !this.failed && this.active) void this.flush();
        });
        return this.flushing;
      }
      async start() {
        const opening = new AbortController();
        this.opening = opening;
        const signal = linkedSignal(this.signal, opening.signal);
        try {
          const response = await voiceFetch('/api/local-voice/stt/stream', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ language: this.language }), signal,
          });
          const result = await response.json();
          if (typeof result.id !== 'string' || result.id === '') throw new Error('invalid stream');
          if (this.signal.aborted || !this.active) {
            void voiceFetch('/api/local-voice/stt/cancel', {
              method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: result.id }), keepalive: true,
            }).catch(() => undefined);
            return;
          }
          this.id = result.id;
          void this.flush();
        } catch (error) {
          if (this.signal.aborted || !this.active) return;
          this.failed = error;
          this.onFailure?.(error);
        } finally {
          if (this.opening === opening) this.opening = null;
        }
      }
      cancel() {
        this.active = false;
        this.opening?.abort();
        this.opening = null;
        this.queue = [];
        if (!this.id) return;
        void voiceFetch('/api/local-voice/stt/cancel', {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: this.id }), keepalive: true,
        }).catch(() => undefined);
      }
    }

    class RecorderPreviewer {
      constructor(recording, language, maximumSeconds, onPartial, onFailure, signal) {
        this.recording = recording;
        this.language = language;
        this.maximumSeconds = maximumSeconds;
        this.onPartial = onPartial;
        this.onFailure = onFailure;
        this.signal = signal;
        this.controller = new AbortController();
        this.active = true;
        this.timer = null;
        this.pending = null;
        this.lastCount = 0;
      }
      async tick() {
        if (!this.active || this.signal.aborted || this.controller.signal.aborted || this.pending) return;
        const pending = this.run();
        this.pending = pending;
        try { await pending; } finally { if (this.pending === pending) this.pending = null; }
      }
      async run() {
        try {
          const preview = await this.recording.preview(this.maximumSeconds);
          if (!preview || !this.active || this.signal.aborted || this.controller.signal.aborted) return;
          if (preview.chunkCount <= this.lastCount) return;
          this.lastCount = preview.chunkCount;
          const response = await voiceFetch(`/api/local-voice/stt?language=${encodeURIComponent(this.language)}`, {
            method: 'POST', headers: { 'content-type': 'audio/wav' }, body: preview.audio,
            signal: linkedSignal(this.signal, this.controller.signal),
          });
          const result = await response.json();
          const text = String(result.text ?? '').trim();
          if (text !== '' && this.active && !this.signal.aborted && !this.controller.signal.aborted) this.onPartial(text);
        } catch (error) {
          if (this.active && !this.signal.aborted && !this.controller.signal.aborted) this.onFailure?.(error);
        }
      }
      start() {
        void this.tick();
        this.timer = setInterval(() => { void this.tick(); }, 1500);
        this.timer.unref?.();
      }
      cancel() {
        this.active = false;
        this.controller.abort();
        clearInterval(this.timer);
        this.timer = null;
        return this.pending;
      }
    }

    function linkedSignal(...signals) {
      if (typeof AbortSignal.any === 'function') return AbortSignal.any(signals);
      const controller = new AbortController();
      const listeners = [];
      const cleanup = () => {
        for (const [signal, listener] of listeners) signal.removeEventListener('abort', listener);
      };
      const abort = event => {
        if (controller.signal.aborted) return;
        cleanup();
        controller.abort(event.target.reason);
      };
      for (const signal of signals) {
        if (signal.aborted) { cleanup(); controller.abort(signal.reason); break; }
        const listener = event => abort(event);
        listeners.push([signal, listener]);
        signal.addEventListener('abort', listener, { once: true });
      }
      return controller.signal;
    }

    async function voiceFetch(path, options = {}) {
      const response = await fetch(path, { credentials: 'same-origin', ...options });
      if (!response.ok) {
        let code = `HTTP ${response.status}`;
        try { const value = await response.json(); code = value?.error?.code || code; } catch { /* non-JSON failure */ }
        throw new Error(code);
      }
      return response;
    }

    let activeAudio = null;
    let latestSpeechRequest = 0;
    let audioContext = null;
    const audioWatchers = new Set();
    async function unlockAudio() {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return null;
      if (!audioContext || audioContext.state === 'closed') audioContext = new Context();
      if (audioContext.state === 'suspended') await audioContext.resume().catch(() => undefined);
      return audioContext;
    }
    function setActiveAudio(audio) {
      activeAudio = audio;
      for (const watcher of audioWatchers) watcher(audio);
    }
    function stopActiveAudio(invalidate = true) {
      if (invalidate) latestSpeechRequest++;
      if (!activeAudio) return;
      try { activeAudio.pause(); activeAudio.removeAttribute('src'); activeAudio.load(); } catch { /* best effort */ }
      setActiveAudio(null);
    }
    async function playBlob(blob) {
      stopActiveAudio(false);
      const context = await unlockAudio();
      if (context && context.state === 'running') {
        const decoded = await context.decodeAudioData(await blob.arrayBuffer());
        const source = context.createBufferSource();
        source.buffer = decoded;
        source.connect(context.destination);
        const listeners = new Map();
        let ended = false;
        const audio = {
          get ended() { return ended; },
          pause() { try { source.stop(); } catch { /* already stopped */ } },
          addEventListener(type, listener) {
            if (type !== 'ended' && type !== 'error') return;
            const set = listeners.get(type) ?? new Set();
            set.add(listener); listeners.set(type, set);
          },
          removeEventListener(type, listener) { listeners.get(type)?.delete(listener); },
        };
        const emit = type => { for (const listener of [...(listeners.get(type) ?? [])]) listener(); };
        source.addEventListener('ended', () => { ended = true; emit('ended'); if (activeAudio === audio) setActiveAudio(null); }, { once: true });
        source.addEventListener('error', () => { emit('error'); if (activeAudio === audio) setActiveAudio(null); }, { once: true });
        setActiveAudio(audio);
        source.start();
        return audio;
      }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.playsInline = true;
      audio.preload = 'auto';
      const cleanup = () => { URL.revokeObjectURL(url); if (activeAudio === audio) setActiveAudio(null); };
      audio.addEventListener('ended', cleanup, { once: true });
      audio.addEventListener('error', cleanup, { once: true });
      setActiveAudio(audio);
      try { await audio.play(); } catch (error) { cleanup(); throw error; }
      return audio;
    }

    function waitForAudioEnd(audio, signal) {
      return new Promise(resolve => {
        let settled = false;
        const done = () => {
          if (settled) return;
          settled = true;
          audio.removeEventListener('ended', done);
          audio.removeEventListener('error', done);
          signal.removeEventListener('abort', done);
          resolve();
        };
        audio.addEventListener('ended', done, { once: true });
        audio.addEventListener('error', done, { once: true });
        signal.addEventListener('abort', done, { once: true });
        if (signal.aborted || audio.ended) done();
      });
    }

    function failureKey(error) {
      const value = String(error?.message ?? error);
      if (value.includes('permission') || value.includes('NotAllowed')) return 'permission';
      if (value.includes('unavailable') || value.includes('NotFound')) return 'unavailable';
      if (value.includes('interrupted')) return 'interrupted';
      if (value === 'empty') return 'empty';
      if (value.includes('model_missing')) return 'modelMissing';
      if (value.includes('model_auth_required')) return 'modelAuthRequired';
      if (value.includes('model_auth_failed')) return 'tokenInvalid';
      if (value.includes('engine_unavailable')) return 'engineUnavailable';
      if (value.includes('payload_too_large')) return 'tooLarge';
      if (value.includes('invalid_audio')) return 'invalidAudio';
      if (value.includes('cancelled')) return 'cancelled';
      return 'failed';
    }

    function captureLimit(stt) {
      const duration = Math.max(0.1, Number(stt?.maxDurationSeconds) || 60);
      const bytes = Math.max(45, Number(stt?.maxAudioBytes) || 4194304);
      return Math.max(0.1, Math.min(duration, (bytes - 44) / 32000));
    }

    class DraftPreview {
      constructor(inputActions, span) {
        this.inputActions = inputActions;
        this.start = span.start;
        this.end = span.end;
        this.revision = span.draftRev;
        this.text = '';
        this.active = false;
        this.conflicted = false;
        this.supported = span.start === span.end;
      }
      remember() {
        const caret = this.inputActions.captureInsertion();
        this.end = caret.end;
        this.revision = caret.draftRev;
        this.active = true;
      }
      replace(text, allowEmpty = false) {
        const next = String(text ?? '').trim();
        if (!this.supported || this.conflicted || (!allowEmpty && next === '')) return false;
        if (this.active && next === this.text) {
          if (this.inputActions.captureInsertion().draftRev === this.revision) return true;
          this.conflicted = true;
          return false;
        }
        const applied = this.inputActions.insertText(next, { start: this.start, end: this.end, draftRev: this.revision });
        if (!applied) { this.conflicted = true; return false; }
        this.text = next;
        if (next === '') this.active = false;
        else this.remember();
        return true;
      }
      update(text) { return this.replace(text); }
      finish(text) { return this.replace(text, true); }
      clear() {
        if (!this.active) return true;
        return this.replace('', true);
      }
    }

    function VoiceControls({ sessionId, inputActions, locked, onActiveChange, t, status, sttLanguage, openSettings, stopAuto, activeSession }) {
      const voiceStatus = useStore(status);
      const selectedLanguage = useStore(sttLanguage);
      const maximumSeconds = captureLimit(voiceStatus.stt);
      const [phase, setPhase] = useState('idle');
      const [message, setMessage] = useState('');
      const [preview, setPreview] = useState('');
      const [capture, setCapture] = useState('');
      const [pending, setPending] = useState('');
      const [retryBlocked, setRetryBlocked] = useState(false);
      const current = useRef(null);
      const generation = useRef(0);
      const expanded = phase !== 'idle';
      useLayoutEffect(() => { onActiveChange?.(expanded); return () => onActiveChange?.(false); }, [expanded, onActiveChange]);

      const cancel = useCallback(() => {
        generation.current++;
        const active = current.current;
        let cleared = true;
        if (active) {
          clearTimeout(active.timer);
          active.uploader?.cancel();
          active.previewer?.cancel();
          if (active.preview) cleared = active.preview.clear();
          active.abort.abort();
          void active.recording.dispose();
        }
        setPreview(''); setCapture(''); setPending('');
        if (!cleared) { setRetryBlocked(true); setMessage(t('previewCleanup')); setPhase('feedback'); return; }
        current.current = null;
        setRetryBlocked(false); setMessage(''); setPhase('idle');
      }, [t]);

      const acknowledgeCleanup = useCallback(() => {
        current.current = null;
        setRetryBlocked(false); setMessage(''); setPhase('idle');
      }, []);

      const finish = useCallback(async () => {
        const active = current.current;
        if (!active || active.phase !== 'recording') return;
        active.phase = 'transcribing';
        const run = generation.current;
        clearTimeout(active.timer);
        active.uploader?.cancel();
        if (active.previewer) await active.previewer.cancel();
        setPhase('transcribing'); setMessage('');
        let unresolved = false;
        try {
          const audio = await active.recording.stop(maximumSeconds);
          if (run !== generation.current) return;
          const response = await voiceFetch(`/api/local-voice/stt?language=${encodeURIComponent(selectedLanguage)}`, {
            method: 'POST', headers: { 'content-type': 'audio/wav' }, body: audio, signal: active.abort.signal,
          });
          const result = await response.json();
          if (run !== generation.current) return;
          const text = String(result.text ?? '').trim();
          if (text === '') {
            if (active.preview && !active.preview.clear()) { unresolved = true; setPreview(''); setRetryBlocked(true); setMessage(t('previewCleanup')); setPhase('feedback'); return; }
            setPreview(''); setMessage(t('empty')); setPhase('feedback'); return;
          }
          const inserted = active.preview ? active.preview.finish(text) : inputActions.insertText(text, active.span);
          if (!inserted) {
            const cleared = active.preview ? active.preview.clear() : true;
            setPreview(''); setPending(text);
            if (!cleared) { unresolved = true; setRetryBlocked(true); setMessage(t('previewCleanup')); setPhase('feedback'); return; }
            setMessage(t('conflict')); setPhase('feedback'); return;
          }
          setPreview(''); setPhase('idle');
        } catch (error) {
          if (run !== generation.current) return;
          if (active.abort.signal.aborted) { setPhase('idle'); return; }
          const cleared = active.preview ? active.preview.clear() : true;
          setPreview('');
          if (!cleared) { unresolved = true; setRetryBlocked(true); setMessage(t('previewCleanup')); setPhase('feedback'); return; }
          setMessage(t(failureKey(error))); setPhase('feedback');
        } finally { if (run === generation.current && !unresolved) current.current = null; }
      }, [inputActions, maximumSeconds, selectedLanguage, t]);

      const start = useCallback(async () => {
        if (locked || current.current || !voiceStatus.stt.available) return;
        stopAuto();
        const run = ++generation.current;
        const active = {
          recording: null, uploader: null, previewer: null, preview: null,
          abort: new AbortController(), span: inputActions.captureInsertion(), phase: 'requesting', timer: null,
        };
        active.preview = active.span.start === active.span.end ? new DraftPreview(inputActions, active.span) : null;
        const streaming = voiceStatus.stt.streaming?.available === true;
        if (streaming) {
          active.uploader = new StreamingUploader(selectedLanguage, text => {
            if (run !== generation.current || current.current !== active || active.phase !== 'recording' || !active.preview) return;
            if (active.preview.update(text)) { setPreview(text); setMessage(''); }
            else { setPreview(''); setMessage(t('previewConflict')); }
          }, () => {
            if (run === generation.current && current.current === active) { setPreview(''); setMessage(t('streamingFallback')); }
          }, active.abort.signal);
        }
        active.recording = new Recording(
          () => { if (current.current === active && active.phase !== 'transcribing') current.current = null; },
          active.uploader ? samples => active.uploader.push(samples) : null,
          () => {
            if (run !== generation.current || current.current !== active || active.phase !== 'recording') return;
            void finish();
          },
          mode => {
            if (run === generation.current && current.current === active) setCapture(mode);
          },
        );
        current.current = active;
        setPreview(''); setCapture(''); setPending(''); setRetryBlocked(false); setMessage(''); setPhase('requesting');
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        try {
          await active.recording.start(error => {
            if (run !== generation.current || current.current !== active || active.phase === 'transcribing') return;
            cancel();
            setMessage(t(failureKey(error))); setPhase('feedback');
          });
          if (run !== generation.current || current.current !== active) return;
          setCapture(active.recording.mode);
          if (!active.preview) setMessage(t('previewSelection'));
          active.phase = 'recording'; setPhase('recording');
          active.timer = setTimeout(() => { void finish(); }, Math.max(1, Math.floor(maximumSeconds * 1000)));
          if (active.uploader && (active.recording.mode === 'worklet' || active.recording.mode === 'script')) await active.uploader.start();
          else if (active.uploader) {
            active.uploader.cancel(); active.uploader = null;
            active.previewer = new RecorderPreviewer(active.recording, selectedLanguage, maximumSeconds, text => {
              if (run !== generation.current || current.current !== active || active.phase !== 'recording' || !active.preview) return;
              if (active.preview.update(text)) { setPreview(text); setMessage(''); }
              else { setPreview(''); setMessage(t('previewConflict')); }
            }, () => {
              if (run === generation.current && current.current === active) { setPreview(''); setMessage(t('streamingFallback')); }
            }, active.abort.signal);
            active.previewer.start();
          }
          if (run !== generation.current || current.current !== active) return;
        } catch (error) {
          await active.recording.dispose();
          if (run === generation.current) {
            current.current = null; setMessage(t(failureKey(error))); setPhase('feedback');
          }
        }
      }, [cancel, finish, inputActions, locked, maximumSeconds, selectedLanguage, stopAuto, t, voiceStatus.stt.available, voiceStatus.stt.streaming?.available]);

      useEffect(() => {
        cancel();
        stopAuto();
        activeSession.set(sessionId);
        return () => { cancel(); if (activeSession.getSnapshot() === sessionId) activeSession.set(null); };
      }, [activeSession, cancel, sessionId, stopAuto]);
      useEffect(() => {
        const blur = () => { if (current.current?.phase === 'recording') cancel(); };
        const visibility = () => { if (document.hidden && current.current && current.current.phase !== 'transcribing') cancel(); };
        const escape = event => { if (event.key === 'Escape' && current.current) { event.preventDefault(); cancel(); } };
        window.addEventListener('blur', blur);
        document.addEventListener('visibilitychange', visibility);
        document.addEventListener('keydown', escape);
        return () => {
          window.removeEventListener('blur', blur);
          document.removeEventListener('visibilitychange', visibility);
          document.removeEventListener('keydown', escape);
        };
      }, [cancel]);

      if (!expanded) return h('div', { className: `${PREFIX}-row`, 'data-voice-activity': 'idle' },
        h('button', {
          type: 'button', className: `${PREFIX}-button`, 'aria-label': t(voiceStatus.stt.available ? 'dictate' : 'setup'),
          title: t(voiceStatus.stt.available ? 'start' : 'setup'), disabled: locked,
          onClick: () => { if (voiceStatus.stt.available) void start(); else openSettings?.(); },
        }, icon('mic')));

      return h('div', { className: `${PREFIX}-row`, 'data-voice-activity': phase, role: 'status' },
        h('button', { type: 'button', className: `${PREFIX}-button`, 'aria-label': t(pending ? 'cancel' : 'cancel'), onClick: cancel }, icon('close')),
        h('span', { className: `${PREFIX}-message${phase === 'feedback' ? ` ${PREFIX}-feedback ${PREFIX}-error` : preview ? ` ${PREFIX}-preview` : ''}`, title: pending || message || preview, 'aria-live': 'polite' },
          (phase === 'requesting' || phase === 'transcribing') && icon('spinner', 14),
          phase === 'feedback' ? (pending || message) : (capture && h(React.Fragment, null,
            h('span', { className: `${PREFIX}-auto-label` }, preview ? t('liveTranscription') : t('captureMode')),
            preview ? '' : t(capture === 'worklet' ? 'captureWorklet' : capture === 'script' ? 'captureScript' : 'captureRecorder'),
            message ? ` · ${message}` : '')) || message || t(phase)),
        phase === 'recording' && h('button', { type: 'button', className: `${PREFIX}-button`, 'aria-label': t('stop'), onClick: () => { void finish(); } }, icon('stop')),
        phase === 'feedback' && pending && h('button', {
          type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`, onClick: () => {
            if (inputActions.insertText(pending, inputActions.captureInsertion())) { setPending(''); setPhase('idle'); }
          },
        }, t('insert')),
        phase === 'feedback' && retryBlocked && h('button', {
          type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`, onClick: acknowledgeCleanup,
        }, t('cleanupDone')),
        phase === 'feedback' && !pending && !retryBlocked && h('button', { type: 'button', className: `${PREFIX}-button`, 'aria-label': t('retry'), onClick: () => { void start(); } }, icon('mic')));
    }

    function SpeakAction({ sessionId, messageId, t, status, ttsLanguage, ttsVoice, voiceCatalog, autoRead, setAutoRead, stopAuto }) {
      const voiceStatus = useStore(status);
      const selectedLanguage = useStore(ttsLanguage);
      const selectedVoice = useStore(ttsVoice);
      const voices = useStore(voiceCatalog).voices;
      const effectiveVoice = voiceForLanguage(voices, selectedLanguage, selectedVoice);
      const automatic = useStore(autoRead);
      const [phase, setPhase] = useState('idle');
      const audioRef = useRef(null);
      const abortRef = useRef(null);
      const mountedRef = useRef(true);
      const stop = useCallback(() => {
        latestSpeechRequest++;
        abortRef.current?.abort();
        if (audioRef.current && activeAudio === audioRef.current) stopActiveAudio();
        audioRef.current = null;
        setPhase('idle');
      }, []);
      const run = useCallback(async () => {
        if (!voiceStatus.tts.available) return;
        void unlockAudio();
        stopAuto();
        abortRef.current?.abort();
        stopActiveAudio();
        const controller = new AbortController();
        abortRef.current = controller;
        const requestId = ++latestSpeechRequest;
        setPhase('loading');
        try {
          const response = await voiceFetch('/api/local-voice/speak', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId, messageId, language: selectedLanguage, voice: effectiveVoice }), signal: controller.signal,
          });
          if (controller.signal.aborted || requestId !== latestSpeechRequest || !mountedRef.current) return;
          const blob = await response.blob();
          if (controller.signal.aborted || requestId !== latestSpeechRequest || !mountedRef.current) return;
          const audio = await playBlob(blob);
          if (controller.signal.aborted || requestId !== latestSpeechRequest || !mountedRef.current) {
            try { audio.pause(); } catch { /* best effort */ }
            return;
          }
          audioRef.current = audio;
          setPhase('playing');
        } catch (error) {
          if (!controller.signal.aborted && mountedRef.current) setPhase('error');
        }
      }, [effectiveVoice, messageId, selectedLanguage, sessionId, stopAuto, voiceStatus.tts.available]);

      useEffect(() => {
        mountedRef.current = true;
        const watcher = next => { if (next !== audioRef.current) setPhase('idle'); };
        audioWatchers.add(watcher);
        return () => {
          mountedRef.current = false;
          audioWatchers.delete(watcher);
          abortRef.current?.abort();
          if (audioRef.current && activeAudio === audioRef.current) stopActiveAudio();
        };
      }, []);
      const label = phase === 'playing' || phase === 'loading' ? t('stopReading') : t('speak');
      return h(React.Fragment, null,
        h('button', {
          type: 'button', className: `${PREFIX}-button ${PREFIX}-read-button`, 'aria-label': label,
          title: t(phase === 'error' ? 'playbackFailed' : label), 'aria-busy': phase === 'loading',
          disabled: !voiceStatus.tts.available,
          onClick: () => {
            if (phase === 'playing' || phase === 'loading') stop();
            else void run();
          },
        }, icon(phase === 'loading' || phase === 'playing' ? 'spinner' : 'speaker', 16)),
        h('button', {
          type: 'button', className: `${PREFIX}-button ${PREFIX}-read-button`, 'aria-label': t('autoDevice'),
          title: t('autoDevice'), 'aria-pressed': automatic, disabled: !voiceStatus.tts.available,
          onClick: () => setAutoRead(!automatic),
        }, icon('speaker-auto', 17)));
    }

    function QuickStart({ t, status, refresh, token, setToken, savingToken, saveToken, tokenFeedback }) {
      const voiceStatus = useStore(status);
      const [running, setRunning] = useState(false);
      const [feedback, setFeedback] = useState('');
      const mountedRef = useRef(true);
      const operationRef = useRef(null);
      const setup = voiceStatus.setup;
      const isPhonon = voiceStatus.tts?.engine === 'phonon';
      const remotePhonon = isPhonon && String(voiceStatus.tts?.model || '').startsWith('hf://');
      const needsToken = remotePhonon && (!voiceStatus.tts?.authConfigured || setup?.phonon?.phase === 'auth_required');
      useEffect(() => {
        mountedRef.current = true;
        return () => {
          mountedRef.current = false;
          const operationId = operationRef.current;
          operationRef.current = null;
          if (operationId !== null) {
            void voiceFetch('/api/local-voice/setup/cancel', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ operationId }), keepalive: true,
            }).catch(() => undefined);
          }
        };
      }, []);
      useEffect(() => {
        if (!needsToken) setFeedback(current => current === t('quickStartTokenNeeded') ? '' : current);
      }, [needsToken, t]);
      const runStep = useCallback(async path => {
        let operationId = null;
        try {
          const response = await voiceFetch(path, { method: 'POST' });
          const started = await response.json();
          operationId = started.operationId;
          operationRef.current = operationId;
          await refresh();
          for (let attempt = 0; attempt < 3600; attempt++) {
            if (!mountedRef.current || operationRef.current !== operationId) return false;
            await new Promise(resolve => setTimeout(resolve, 1000));
            await refresh();
            const current = status.getSnapshot().setup;
            const phase = path.endsWith('/parakeet') ? current?.parakeet?.phase : current?.phonon?.phase;
            if (phase !== 'installing') return phase === 'ready';
          }
          return false;
        } catch (error) {
          if (mountedRef.current) {
            setFeedback(path.endsWith('/parakeet') && String(error?.message).includes('engine_unavailable')
              ? t('platformUnsupported') : t('setupFailed'));
          }
          return false;
        } finally {
          if (operationRef.current === operationId) operationRef.current = null;
        }
      }, [refresh, status, t]);
      const cancel = useCallback(async () => {
        const operationId = operationRef.current;
        operationRef.current = null;
        if (operationId !== null) {
          await voiceFetch('/api/local-voice/setup/cancel', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ operationId }),
          }).catch(() => undefined);
        }
        if (mountedRef.current) { setRunning(false); setFeedback(t('cancelled')); }
      }, [t]);
      const guided = useCallback(async () => {
        if (running) return;
        setRunning(true); setFeedback('');
        const current = status.getSnapshot();
        if (!current.stt?.hasExecutable) { setFeedback(t('platformUnsupported')); setRunning(false); return; }
        if (current.setup?.parakeet?.phase !== 'ready') {
          const ready = await runStep('/api/local-voice/setup/parakeet');
          if (!ready) { if (mountedRef.current) setRunning(false); return; }
        }
        const latest = status.getSnapshot();
        if (latest.tts?.engine !== 'phonon') { if (mountedRef.current) setRunning(false); return; }
        const authNeeded = String(latest.tts?.model || '').startsWith('hf://')
          && (!latest.tts?.authConfigured || latest.setup?.phonon?.phase === 'auth_required');
        if (authNeeded) {
          setFeedback(t('quickStartTokenNeeded'));
          if (mountedRef.current) setRunning(false);
          return;
        }
        const ready = await runStep('/api/local-voice/setup/phonon');
        if (mountedRef.current) setRunning(false);
      }, [runStep, running, status, t]);
      if (!setup) return null;
      const label = phase => phase === 'ready' ? t('setupReady')
        : phase === 'installing' ? t('setupInstalling')
          : phase === 'auth_required' ? t('setupAuthRequired')
            : phase === 'failed' ? t('setupFailed') : t('setupMissing');
      const step = (name, title, path) => h('div', { className: `${PREFIX}-setup-step`, key: name },
        h('div', null,
          h('strong', null, title),
          h('span', { className: `${PREFIX}-note` }, ` · ${label(setup[name]?.phase)}`)),
        (name === 'parakeet' && !voiceStatus.stt?.hasExecutable
          ? t('platformUnsupported') : setup[name]?.message)
          && h('p', { className: `${PREFIX}-note` }, name === 'parakeet' && !voiceStatus.stt?.hasExecutable
            ? t('platformUnsupported') : setup[name].message),
        setup[name]?.phase === 'installing' && h('progress', {
          className: `${PREFIX}-progress`, max: 100, value: Math.round((setup[name].progress || 0) * 100),
          'aria-label': `${title}: ${label('installing')}`,
        }),
        h('button', {
          type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`,
          disabled: running || setup[name]?.phase === 'ready' || setup[name]?.phase === 'installing'
            || (name === 'parakeet' && !voiceStatus.stt?.hasExecutable),
          'aria-busy': setup[name]?.phase === 'installing',
          onClick: () => { if (!running) { setRunning(true); void runStep(path).finally(() => { if (mountedRef.current) setRunning(false); }); } },
        }, name === 'parakeet' ? t('setupParakeet') : t('setupPhonon')));
      return h('section', { className: `${PREFIX}-card`, 'data-quick-start': true },
        h('h3', null, t('quickStart')),
        h('p', { className: `${PREFIX}-note` }, t('quickStartHint')),
        step('parakeet', t('stt'), '/api/local-voice/setup/parakeet'),
        isPhonon && step('phonon', t('tts'), '/api/local-voice/setup/phonon'),
        needsToken && h(React.Fragment, null,
          h('p', { className: `${PREFIX}-note` },
            h('a', {
              href: 'https://huggingface.co/gradium/phonon-40m-multilingual',
              target: '_blank', rel: 'noopener noreferrer',
              style: { color: 'var(--dsw-alias-state-business-primary)' },
            }, t('acceptTerms'))),
          h('label', { className: `${PREFIX}-field` },
            h('span', null, t('hfToken')),
            h('input', {
              type: 'password', value: token, maxLength: 512, autoComplete: 'off', spellCheck: false,
              placeholder: t('hfTokenPlaceholder'), 'aria-label': t('hfToken'),
              onChange: event => setToken(event.target.value),
            })),
          h('div', { className: `${PREFIX}-field` },
            h('button', {
              type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`,
              disabled: savingToken || token.trim() === '', 'aria-busy': savingToken,
              'aria-label': savingToken ? t('savingToken') : t('saveToken'),
              onClick: () => { void saveToken(); },
            }, savingToken ? icon('spinner', 14) : t('saveToken'))),
          tokenFeedback && h('p', { className: `${PREFIX}-note`, role: 'status' }, tokenFeedback)),
        h('div', { className: `${PREFIX}-field` },
          h('button', {
            type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`, disabled: running,
            'aria-busy': running, 'aria-label': running ? t('guidedRunning') : t('guidedSetup'),
            onClick: () => { void guided(); },
          }, running ? icon('spinner', 14) : t('guidedSetup')),
          running && h('button', {
            type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`, onClick: () => { void cancel(); },
          }, t('cancelSetup'))),
        feedback && h('p', { className: `${PREFIX}-note ${PREFIX}-error`, role: 'status' }, feedback));
    }

    function VoiceSettings({ t, status, autoRead, setAutoRead, sttLanguage, ttsLanguage, ttsVoice, voiceCatalog, loadVoices, refresh, stopAuto }) {
      const voiceStatus = useStore(status);
      const automatic = useStore(autoRead);
      const recognitionLanguage = useStore(sttLanguage);
      const synthesisLanguage = useStore(ttsLanguage);
      const selectedVoice = useStore(ttsVoice);
      const catalog = useStore(voiceCatalog);
      const voices = catalog.voices;
      const loadingVoices = catalog.loading;
      const voiceError = catalog.error;
      const effectiveVoice = voiceForLanguage(voices, synthesisLanguage, selectedVoice);
      const [sample, setSample] = useState('Bonjour, je suis votre assistant vocal local.');
      const [testing, setTesting] = useState(false);
      const [preparing, setPreparing] = useState(false);
      const [feedback, setFeedback] = useState('');
      const [token, setToken] = useState('');
      const [savingToken, setSavingToken] = useState(false);
      const [tokenFeedback, setTokenFeedback] = useState('');
      const [sttTesting, setSttTesting] = useState(false);
      const [sttFeedback, setSttFeedback] = useState('');
      const mountedRef = useRef(true);
      const abortRef = useRef(null);
      const testAudioRef = useRef(null);
      const sttAbortRef = useRef(null);
      const sttRecordingRef = useRef(null);
      const stopTest = useCallback(() => {
        latestSpeechRequest++;
        abortRef.current?.abort();
        if (testAudioRef.current && activeAudio === testAudioRef.current) stopActiveAudio();
        testAudioRef.current = null;
        setTesting(false);
      }, []);
      const test = useCallback(async () => {
        if (!voiceStatus.tts.available || sample.trim() === '') return;
        void unlockAudio();
        stopAuto();
        abortRef.current?.abort();
        stopActiveAudio();
        const controller = new AbortController();
        abortRef.current = controller;
        const requestId = ++latestSpeechRequest;
        setTesting(true); setFeedback('');
        try {
          const response = await voiceFetch('/api/local-voice/tts', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text: sample, language: synthesisLanguage, voice: effectiveVoice }), signal: controller.signal,
          });
          if (controller.signal.aborted || requestId !== latestSpeechRequest || !mountedRef.current) return;
          const blob = await response.blob();
          if (controller.signal.aborted || requestId !== latestSpeechRequest || !mountedRef.current) return;
          const audio = await playBlob(blob);
          if (controller.signal.aborted || requestId !== latestSpeechRequest || !mountedRef.current) {
            try { audio.pause(); } catch { /* best effort */ }
            return;
          }
          testAudioRef.current = audio;
        } catch (error) {
          if (!controller.signal.aborted && mountedRef.current) setFeedback(t(failureKey(error)));
        } finally {
          if (requestId === latestSpeechRequest && mountedRef.current) setTesting(false);
        }
      }, [effectiveVoice, sample, stopAuto, synthesisLanguage, t, voiceStatus.tts.available]);
      useEffect(() => {
        mountedRef.current = true;
        return () => {
          mountedRef.current = false;
          abortRef.current?.abort();
          sttAbortRef.current?.abort();
          void sttRecordingRef.current?.dispose();
          if (testAudioRef.current && activeAudio === testAudioRef.current) stopActiveAudio();
        };
      }, []);
      const prepare = useCallback(async () => {
        if (!voiceStatus.stt.modelDirectory) { setFeedback(t('setupHint')); return; }
        setPreparing(true); setFeedback('');
        try {
          await voiceFetch('/api/local-voice/prepare', { method: 'POST' });
          await refresh();
        } catch { setFeedback(t('loadFailed')); }
        finally { setPreparing(false); }
      }, [refresh, t, voiceStatus.stt.modelDirectory]);
      const saveToken = useCallback(async () => {
        if (token.trim() === '' || savingToken) return;
        setSavingToken(true); setTokenFeedback('');
        try {
          const response = await voiceFetch('/api/local-voice/hf-token', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ token: token.trim() }),
          });
          const result = await response.json();
          if (!mountedRef.current) return;
          setToken('');
          setTokenFeedback(t('tokenSaved', { account: result.account }));
          await refresh();
        } catch (error) {
          if (mountedRef.current) setTokenFeedback(t(failureKey(error)));
        } finally {
          if (mountedRef.current) setSavingToken(false);
        }
      }, [refresh, savingToken, t, token]);
      const testStt = useCallback(async () => {
        if (!voiceStatus.stt.available || sttTesting) return;
        const controller = new AbortController();
        sttAbortRef.current = controller;
        const recording = new Recording(() => { if (sttRecordingRef.current === recording) sttRecordingRef.current = null; });
        sttRecordingRef.current = recording;
        setSttTesting(true); setSttFeedback(t('testingStt'));
        try {
          await recording.start();
          await new Promise(resolve => setTimeout(resolve, 3000));
          const audio = await recording.stop(voiceStatus.stt.maxDurationSeconds || 60);
          const response = await voiceFetch(`/api/local-voice/stt?language=${encodeURIComponent(recognitionLanguage)}`, {
            method: 'POST', headers: { 'content-type': 'audio/wav' }, body: audio, signal: controller.signal,
          });
          const result = await response.json();
          const text = String(result.text ?? '').trim();
          setSttFeedback(text === '' ? t('sttTestEmpty') : t('sttTestOk', { text }));
        } catch (error) {
          if (!controller.signal.aborted) setSttFeedback(t(failureKey(error) === 'failed' ? 'sttTestFailed' : failureKey(error)));
        } finally {
          await recording.dispose();
          if (sttRecordingRef.current === recording) sttRecordingRef.current = null;
          if (mountedRef.current) setSttTesting(false);
        }
      }, [recognitionLanguage, sttTesting, t, voiceStatus.stt.available, voiceStatus.stt.maxDurationSeconds]);
      const cancelStt = useCallback(() => {
        sttAbortRef.current?.abort();
        void sttRecordingRef.current?.dispose();
        sttRecordingRef.current = null;
        setSttTesting(false);
        setSttFeedback(t('cancelled'));
      }, [t]);
      const languageName = code => {
        try {
          return typeof Intl !== 'undefined' && Intl.DisplayNames
            ? new Intl.DisplayNames([typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en'], { type: 'language' }).of(code) || code
            : code;
        } catch { return code; }
      };
      const sttState = voiceStatus.stt.available ? t('ready')
        : voiceStatus.stt.preparation?.phase === 'loading' ? t('preparing') : t('unavailable');
      const ttsState = voiceStatus.tts.available ? t('installed') : t('unavailable');
      const selectedVoiceRecord = voices.find(voice => voice.id === effectiveVoice);
      const languageVoices = voices.filter(voice => voice.language === synthesisLanguage);
      const voiceOptions = languageVoices.length > 0 ? languageVoices : voices;
      useEffect(() => {
        if (effectiveVoice !== selectedVoice) {
          ttsVoice.set(effectiveVoice); savePreference('ttsVoice', effectiveVoice);
        }
      }, [effectiveVoice, selectedVoice, ttsVoice]);
      return h('section', { className: `${PREFIX}-card` },
        h('h3', null, t('settings')),
        h(QuickStart, { t, status, refresh, token, setToken, savingToken, saveToken, tokenFeedback }),
        voiceStatus.error && h('p', { className: `${PREFIX}-callout ${PREFIX}-error`, role: 'alert' },
          `${t('statusFailed')} ${voiceStatus.error}`,
          h('button', { type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`, onClick: () => { void refresh(); } }, t('retry'))),
        h('dl', { className: `${PREFIX}-status` },
          h('dt', null, t('stt')), h('dd', null, `${sttState} · ${voiceStatus.stt.name ?? 'Parakeet'}`),
          h('dt', null, t('liveTranscription')), h('dd', null, voiceStatus.stt.streaming?.available ? t('ready') : t('unavailable')),
          voiceStatus.platform && h('dt', null, t('platform')), voiceStatus.platform && h('dd', null, voiceStatus.platform),
          h('dt', null, `${t('model')} STT`), h('dd', null, voiceStatus.stt.modelDirectory || t('unavailable')),
          voiceStatus.stt.executable && h('dt', null, t('executable')), voiceStatus.stt.executable && h('dd', null, voiceStatus.stt.executable),
          voiceStatus.stt.preparation?.message && h(React.Fragment, null,
            h('dt', null, t('status')), h('dd', null, voiceStatus.stt.preparation.message)),
          voiceStatus.stt.preparation?.lastError && h(React.Fragment, null,
            h('dt', null, t('lastError')), h('dd', null, voiceStatus.stt.preparation.lastError)),
          h('dt', null, t('tts')), h('dd', null, `${ttsState} · ${voiceStatus.tts.engine ?? '—'}`),
          voiceStatus.tts.reason && h('dt', null, t('status')), voiceStatus.tts.reason && h('dd', null, voiceStatus.tts.reason),
          h('dt', null, `${t('model')} TTS`), h('dd', null, voiceStatus.tts.model || '—')),
        !voiceStatus.stt.modelDirectory && h('p', { className: `${PREFIX}-callout` }, t('setupHint')),
        h('div', { className: `${PREFIX}-field` },
          h('button', {
            type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`,
            disabled: preparing || voiceStatus.stt.available || !voiceStatus.stt.modelDirectory,
            onClick: () => { void prepare(); },
          }, preparing ? icon('spinner', 14) : t('loadModel'))),
        h('div', { className: `${PREFIX}-field` },
          h('button', {
            type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`,
            disabled: !voiceStatus.stt.available, 'aria-busy': sttTesting,
            'aria-label': sttTesting ? t('cancelTest') : t('testStt'),
            onClick: () => { if (sttTesting) cancelStt(); else void testStt(); },
          }, sttTesting ? t('testingStt') : t('testStt'))),
        sttFeedback && h('p', { className: `${PREFIX}-note`, role: 'status' }, sttFeedback),
        h('label', { className: `${PREFIX}-field` },
          h('span', null, t('sttLanguage')),
          h('select', {
            value: recognitionLanguage, 'aria-label': t('sttLanguage'),
            onChange: event => { sttLanguage.set(event.target.value); savePreference('sttLanguage', event.target.value); },
          }, ['auto'].map(value => h('option', { key: value, value }, languageName(value))))),
        h('label', { className: `${PREFIX}-field` },
          h('span', null, t('ttsLanguage')),
          h('select', {
            value: synthesisLanguage, 'aria-label': t('ttsLanguage'),
            onChange: event => {
              const language = event.target.value;
              ttsLanguage.set(language); savePreference('ttsLanguage', language);
              const matching = voiceForLanguage(voices, language, selectedVoice);
              if (matching !== selectedVoice) {
                ttsVoice.set(matching); savePreference('ttsVoice', matching);
              }
            },
          }, (voiceStatus.tts.languages || ['fr', 'en', 'de', 'es', 'pt']).map(value => h('option', { key: value, value }, languageName(value))))),
        voiceStatus.tts.engine === 'phonon' && h('label', { className: `${PREFIX}-field` },
          h('span', null, t('ttsVoice')),
          h('select', {
            value: effectiveVoice, 'aria-label': t('ttsVoice'), disabled: !voiceStatus.tts.available,
            onChange: event => { ttsVoice.set(event.target.value); savePreference('ttsVoice', event.target.value); },
          }, voiceOptions.map(voice => h('option', { key: voice.id, value: voice.id, title: voice.description }, voice.id === 'default' ? t('defaultVoice') : voice.name)))),
        voiceStatus.tts.engine === 'phonon' && h('p', { className: `${PREFIX}-note` },
          t('voicesForLanguage', { language: languageName(synthesisLanguage) })),
        voiceStatus.tts.engine === 'phonon' && h('div', { className: `${PREFIX}-field` },
          h('button', { type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`, disabled: loadingVoices || !voiceStatus.tts.available, onClick: () => { void loadVoices(); } },
            loadingVoices ? icon('spinner', 14) : null, loadingVoices ? t('loadingVoices') : t('refreshVoices'))),
        voiceStatus.tts.engine === 'phonon' && selectedVoiceRecord?.description
          && h('p', { className: `${PREFIX}-note` }, `${t('voiceDescription')}: ${selectedVoiceRecord.description}`),
        voiceError && h('p', { className: `${PREFIX}-note ${PREFIX}-error`, role: 'alert' }, t(voiceError)),
        h('label', { className: `${PREFIX}-field` },
          h('input', {
            type: 'checkbox', checked: automatic,
            onChange: event => {
              if (!event.target.checked) stopAuto();
              setAutoRead(event.target.checked);
            },
          }),
          h('span', null, t('autoRead'))),
        h('div', { className: `${PREFIX}-field` },
          h('input', {
            value: sample, maxLength: 4096, placeholder: t('testPlaceholder'), 'aria-label': t('testPlaceholder'),
            onChange: event => setSample(event.target.value),
          }),
          h('button', {
            type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`, disabled: !voiceStatus.tts.available,
            'aria-busy': testing, 'aria-label': testing ? t('cancelTest') : t('test'),
            onClick: () => { if (testing) stopTest(); else void test(); },
          }, testing ? t('testingSpeech') : t('test'))),
        feedback && h('p', { className: `${PREFIX}-note ${PREFIX}-error`, role: 'alert' }, feedback),
        voiceStatus.tts.engine === 'phonon' && String(voiceStatus.tts.model || '').startsWith('hf://')
          && h('p', { className: `${PREFIX}-note` }, t('firstDownload')),
        voiceStatus.tts.engine === 'phonon' && h('p', { className: `${PREFIX}-note` }, t('licenseNote')));
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const status = createStore({
          stt: { available: false, name: 'Parakeet', languages: ['auto'], maxDurationSeconds: 60, maxAudioBytes: 4194304, streaming: { available: false } },
          tts: { available: false, engine: 'phonon', languages: ['fr', 'en', 'de', 'es', 'pt'] },
          error: null,
        });
        const device = deviceKey();
        const autoReadKey = `autoRead:${device}`;
        const legacyAutoRead = device === 'desktop' ? preference('autoRead', 'false') : 'false';
        const autoRead = createStore(preference(autoReadKey, legacyAutoRead) === 'true');
        const setAutoRead = value => {
          autoRead.set(value);
          savePreference(autoReadKey, String(value));
          if (value) void unlockAudio(); else stopAuto();
        };
        const activeSession = createStore(null);
        const sttLanguage = createStore(preference('sttLanguage', 'auto'));
        const ttsLanguage = createStore(preference('ttsLanguage', 'fr'));
        const ttsVoice = createStore(preference('ttsVoice', 'default'));
        const voiceCatalog = createStore({ voices: [{ id: 'default', name: 'default', language: 'auto', description: 'Checkpoint default voice' }], loading: false, error: '' });
        let voiceCatalogRequest = null;
        const loadVoices = async () => {
          const tts = status.getSnapshot().tts;
          if (tts?.engine !== 'phonon' || !tts?.available) return;
          if (voiceCatalogRequest) return voiceCatalogRequest;
          voiceCatalog.set({ ...voiceCatalog.getSnapshot(), loading: true, error: '' });
          voiceCatalogRequest = (async () => {
            try {
              const response = await voiceFetch('/api/local-voice/voices');
              const result = await response.json();
              if (Array.isArray(result.voices)) voiceCatalog.set({ voices: result.voices, loading: false, error: '' });
              else voiceCatalog.set({ ...voiceCatalog.getSnapshot(), loading: false, error: 'voiceListFailed' });
            } catch {
              voiceCatalog.set({ ...voiceCatalog.getSnapshot(), loading: false, error: 'voiceListFailed' });
            } finally { voiceCatalogRequest = null; }
          })();
          return voiceCatalogRequest;
        };
        const openSettings = () => { ctx.get('pluginNavigation')?.openBundle('@local/dsh-voice'); };
        const pendingAuto = [];
        let autoAbort = null;
        let autoAudio = null;
        let autoFlushing = false;
        let disposed = false;
        const stopAuto = () => {
          pendingAuto.length = 0;
          autoAbort?.abort();
          if (autoAudio && activeAudio === autoAudio) stopActiveAudio();
          autoAudio = null;
        };
        const autoSpeak = async target => {
          if (disposed || !autoRead.getSnapshot() || !status.getSnapshot().tts?.available) return;
          autoAbort?.abort();
          stopActiveAudio();
          const controller = new AbortController();
          autoAbort = controller;
          const requestId = ++latestSpeechRequest;
          try {
            const response = await voiceFetch('/api/local-voice/speak', {
              method: 'POST', headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ ...target, language: ttsLanguage.getSnapshot(), voice: voiceForLanguage(voiceCatalog.getSnapshot().voices, ttsLanguage.getSnapshot(), ttsVoice.getSnapshot()) }), signal: controller.signal,
            });
            if (controller.signal.aborted || requestId !== latestSpeechRequest || disposed) return;
            const blob = await response.blob();
            if (controller.signal.aborted || requestId !== latestSpeechRequest || disposed) return;
            const audio = await playBlob(blob);
            if (controller.signal.aborted || requestId !== latestSpeechRequest || disposed) {
              try { audio.pause(); } catch { /* best effort */ }
              return;
            }
            autoAudio = audio;
            await waitForAudioEnd(audio, controller.signal);
            if (autoAudio === audio) autoAudio = null;
          } catch { /* manual answer action remains available */ }
        };
        const flushAuto = async () => {
          if (autoFlushing || disposed || !autoRead.getSnapshot() || !status.getSnapshot().tts?.available) return;
          autoFlushing = true;
          try {
            while (pendingAuto.length > 0 && !disposed && autoRead.getSnapshot() && status.getSnapshot().tts?.available) {
              await autoSpeak(pendingAuto.shift());
            }
          } finally { autoFlushing = false; }
        };
        const refresh = async () => {
          try {
            const response = await voiceFetch('/api/local-voice/status');
            status.set({ ...await response.json(), error: null });
            void loadVoices();
            void flushAuto();
          } catch (error) { status.set({ ...status.getSnapshot(), error: String(error?.message ?? error) }); }
        };
        ctx.effect(() => {
          const style = document.createElement('style');
          style.textContent = CSS;
          document.head.append(style);
          return () => style.remove();
        }, 'local-voice: styles');
        ctx.effect(() => {
          const disposeEn = ctx.locale.register(NS, 'en', en);
          const disposeFr = ctx.locale.register(NS, 'fr', fr);
          return () => { disposeEn(); disposeFr(); };
        }, 'local-voice: locales');
        ctx.effect(() => {
          void refresh();
          const interval = setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
          const visibility = () => { if (!document.hidden) void refresh(); };
          document.addEventListener('visibilitychange', visibility);
          return () => { clearInterval(interval); document.removeEventListener('visibilitychange', visibility); };
        }, 'local-voice: status');
        ctx.effect(() => {
          disposed = false;
          const source = new EventSource('/api/local-voice/events');
          source.onmessage = event => {
            let target;
            try { target = JSON.parse(event.data); } catch { return; }
            if (typeof target?.sessionId !== 'string' || typeof target?.messageId !== 'string') return;
            if (target.sessionId !== activeSession.getSnapshot() || !autoRead.getSnapshot()) return;
            pendingAuto.push({ sessionId: target.sessionId, messageId: target.messageId });
            if (pendingAuto.length > 10) pendingAuto.splice(0, pendingAuto.length - 10);
            void flushAuto();
          };
          return () => {
            disposed = true;
            source.close();
            stopAuto();
            stopActiveAudio();
          };
        }, 'local-voice: automatic read-aloud');
        ctx.effect(() => () => stopActiveAudio(), 'local-voice: audio');

        ctx.slots.inject('conversation.input.activity', () => ctx.slots.register({
          name: 'conversation.input.activity', id: 'local-voice', order: 20, locale: NS,
          inject: () => ({ status, sttLanguage, openSettings, stopAuto, activeSession }),
        }, VoiceControls));
        ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
          name: 'conversation.chat.assistant-actions', id: 'local-voice-speak', order: 20, locale: NS,
          inject: () => ({ status, ttsLanguage, ttsVoice, voiceCatalog, autoRead, setAutoRead, stopAuto }),
        }, SpeakAction));
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: '@local/dsh-voice', locale: NS,
          inject: () => ({ status, autoRead, setAutoRead, sttLanguage, ttsLanguage, ttsVoice, voiceCatalog, loadVoices, refresh, stopAuto }),
        }, VoiceSettings));
      },
    };
  },
});
