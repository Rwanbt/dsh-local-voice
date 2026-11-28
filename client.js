window.__ModuleLoader__.load({
  id: '@local/dsh-voice',
  factory(require) {
    const React = require('react');
    const ReactDOM = require('react-dom');
    const {
      useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore,
    } = React;
    const h = React.createElement;
    const NS = 'local-voice';
    const PREFIX = 'dshlv';

    const en = {
      dictate: 'Dictate with Parakeet', start: 'Start recording', stop: 'Stop and transcribe', cancel: 'Cancel',
      requesting: 'Requesting microphone…', recording: 'Recording…', transcribing: 'Transcribing…',
      insert: 'Insert text', retry: 'Retry', empty: 'No speech was recognized.', failed: 'Voice operation failed.',
      conflict: 'The draft changed. Keep the transcript and insert it at the current cursor.',
      permission: 'Microphone permission was denied.', unavailable: 'Microphone capture is unavailable.',
      interrupted: 'Microphone capture was interrupted.', setup: 'Configure the local voice models in Plugins.',
      autoRead: 'Read answers aloud', autoReadShort: 'Auto', autoReadOn: 'Automatic read-aloud is on', autoReadOff: 'Automatic read-aloud is off',
      speak: 'Read this answer aloud', speaking: 'Preparing speech…', playing: 'Reading aloud…', stopReading: 'Stop reading', playbackFailed: 'Playback failed. Tap to retry.',
      voiceDock: 'Voice on this device', readLatest: 'Read latest response', voiceOptions: 'Voice options', autoDevice: 'Automatic read-aloud on this device', autoShort: 'Auto', deviceOnly: 'Sound plays only on this device.', recentResponses: 'Recent responses', noResponses: 'No finalized response yet.', untitledResponse: 'Response', closePanel: 'Close voice options',
      settings: 'Local voice', status: 'Engine status', stt: 'Speech to text', tts: 'Text to speech',
      ready: 'Ready', installed: 'Engine installed', unavailable: 'Unavailable', language: 'Speech language', sttLanguage: 'Recognition language', ttsLanguage: 'Synthesis language', test: 'Test speech',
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
      requesting: 'Demande du microphone…', recording: 'Enregistrement…', transcribing: 'Transcription…',
      insert: 'Insérer le texte', retry: 'Réessayer', empty: 'Aucune parole reconnue.', failed: 'L’opération vocale a échoué.',
      conflict: 'Le brouillon a changé. Conservez la transcription et insérez-la au curseur actuel.',
      permission: 'L’autorisation du microphone a été refusée.', unavailable: 'La capture du microphone est indisponible.',
      interrupted: 'La capture du microphone a été interrompue.', setup: 'Configurez les modèles vocaux locaux dans Plugins.',
      autoRead: 'Lire les réponses à voix haute', autoReadShort: 'Auto', autoReadOn: 'La lecture automatique est activée', autoReadOff: 'La lecture automatique est désactivée',
      speak: 'Lire cette réponse à voix haute', speaking: 'Préparation de la parole…', playing: 'Lecture en cours…', stopReading: 'Arrêter la lecture', playbackFailed: 'La lecture a échoué. Appuyez pour réessayer.',
      voiceDock: 'Voix sur cet appareil', readLatest: 'Lire la dernière réponse', voiceOptions: 'Options vocales', autoDevice: 'Lecture automatique sur cet appareil', autoShort: 'Auto', deviceOnly: 'Le son sort uniquement sur cet appareil.', recentResponses: 'Réponses récentes', noResponses: 'Aucune réponse finalisée pour le moment.', untitledResponse: 'Réponse', closePanel: 'Fermer les options vocales',
      settings: 'Voix locale', status: 'État des moteurs', stt: 'Reconnaissance vocale', tts: 'Synthèse vocale',
      ready: 'Prêt', installed: 'Moteur installé', unavailable: 'Indisponible', language: 'Langue de synthèse', sttLanguage: 'Langue de reconnaissance', ttsLanguage: 'Langue de synthèse', test: 'Tester la voix',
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
.${PREFIX}-message.${PREFIX}-feedback{white-space:pre-wrap;overflow:visible;text-overflow:clip;line-height:1.45;max-height:96px;overflow-y:auto}
.${PREFIX}-auto-label{font-size:11px;color:var(--dsw-alias-label-tertiary);flex:none}
.${PREFIX}-callout{padding:10px 12px;border-radius:8px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary);line-height:1.5}
.${PREFIX}-setup-step{display:grid;gap:8px;padding:10px 0;border-bottom:0.5px solid var(--dsw-alias-border-l1)}
.${PREFIX}-setup-step:last-of-type{border-bottom:0}
.${PREFIX}-progress{width:100%;height:6px;accent-color:var(--dsw-alias-state-business-primary)}
.${PREFIX}-error{color:var(--dsw-alias-state-error-primary)}
.${PREFIX}-inline{padding:0 10px;width:auto;min-width:32px;font:inherit;font-size:12px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:8px}
.${PREFIX}-read-button{width:32px;min-height:32px;padding:0;gap:0;border:0;border-radius:8px}
.${PREFIX}-voice-dock{display:flex;align-items:center;gap:6px;width:100%;min-width:0;padding:2px 4px;pointer-events:auto}
.${PREFIX}-voice-dock .${PREFIX}-button{width:36px;height:36px}
.${PREFIX}-voice-dock .${PREFIX}-inline{width:auto;min-width:48px;padding:0 10px;font-size:11px}
.${PREFIX}-voice-dock-spacer{flex:1}
.${PREFIX}-voice-panel{position:fixed;z-index:1200;right:16px;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);width:min(320px,calc(100vw - 32px));max-height:min(420px,calc(100vh - 120px));overflow:auto;padding:14px;border:0.5px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-2);box-shadow:0 12px 36px rgba(0,0,0,.22);color:var(--dsw-alias-label-primary)}
.${PREFIX}-voice-panel header{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.${PREFIX}-voice-panel header strong{flex:1;font-size:13px}
.${PREFIX}-voice-panel label{display:flex;align-items:center;gap:8px;min-height:40px;font-size:12px;cursor:pointer}
.${PREFIX}-voice-panel input{accent-color:var(--dsw-alias-state-business-primary)}
.${PREFIX}-voice-panel ul{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:4px}
.${PREFIX}-voice-panel li button{display:block;width:100%;padding:9px 10px;border:0;border-radius:8px;background:transparent;color:inherit;text-align:left;font:inherit;font-size:12px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.${PREFIX}-voice-panel li button:hover{background:var(--dsw-alias-interactive-bg-hover)}
.${PREFIX}-voice-panel .${PREFIX}-note{margin-top:8px}
.${PREFIX}-card{display:grid;gap:14px;padding:16px;margin:12px 0;border:0.5px solid var(--dsw-alias-border-l1);border-radius:10px;font-size:13px;color:var(--dsw-alias-label-primary)}
.${PREFIX}-card h3{margin:0;font-size:14px}
.${PREFIX}-status{display:grid;grid-template-columns:120px minmax(0,1fr);gap:8px 12px}
.${PREFIX}-status dt{color:var(--dsw-alias-label-tertiary)}
.${PREFIX}-status dd{margin:0;min-width:0;overflow-wrap:anywhere}
.${PREFIX}-field{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.${PREFIX}-field select,.${PREFIX}-field input{min-width:0;border:0.5px solid var(--dsw-alias-border-l1);border-radius:6px;padding:7px 9px;background:transparent;color:inherit;font:inherit}
.${PREFIX}-field input{flex:1}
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

    class Recording {
      constructor(onDispose) {
        this.onDispose = onDispose;
        this.lifetime = new AbortController();
        this.stream = null;
        this.recorder = null;
        this.context = null;
        this.chunks = [];
        this.wakeLock = null;
        this.disposal = null;
      }
      async start(onError) {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('unavailable');
        try {
          this.stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false,
          });
        } catch (error) {
          if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') throw new Error('permission');
          if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') throw new Error('unavailable');
          throw error;
        }
        if (this.lifetime.signal.aborted) { this.stream.getTracks().forEach(track => track.stop()); throw new Error('interrupted'); }
        try {
          this.context = new AudioContext();
          await this.context.resume();
          this.recorder = new MediaRecorder(this.stream);
          this.recorder.ondataavailable = event => { if (!this.lifetime.signal.aborted && event.data.size > 0) this.chunks.push(event.data); };
          this.recorder.onerror = () => onError?.(new Error('interrupted'));
          this.recorder.start(250);
          for (const track of this.stream.getTracks()) track.addEventListener('ended', () => onError?.(new Error('interrupted')), { once: true });
          try { this.wakeLock = await navigator.wakeLock?.request('screen'); } catch { /* optional */ }
          if (this.lifetime.signal.aborted) throw new Error('interrupted');
        } catch (error) { await this.dispose(); throw error; }
      }
      async stop(maximumSeconds) {
        const recorder = this.recorder;
        const context = this.context;
        if (!recorder || !context || recorder.state !== 'recording') throw new Error('empty');
        try {
          await new Promise((resolve, reject) => {
            recorder.onstop = () => resolve();
            recorder.onerror = () => reject(new Error('empty'));
            recorder.stop();
          });
          this.stream?.getTracks().forEach(track => track.stop());
          this.lifetime.signal.throwIfAborted();
          const blob = new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size === 0) throw new Error('empty');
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
        } finally { await this.dispose(); }
      }
      dispose() {
        if (this.disposal) return this.disposal;
        this.disposal = (async () => {
          this.lifetime.abort();
          try { if (this.recorder?.state === 'recording') this.recorder.stop(); } catch { /* best effort */ }
          this.stream?.getTracks().forEach(track => track.stop());
          this.stream = null;
          try { await this.wakeLock?.release(); } catch { /* best effort */ }
          this.wakeLock = null;
          const context = this.context;
          this.context = null;
          try { if (context && context.state !== 'closed') await context.close(); } catch { /* best effort */ }
          this.chunks = [];
          this.onDispose?.();
        })();
        return this.disposal;
      }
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

    function assistantPreview(node) {
      const blocks = node?.data?.blocks ?? node?.data?.finalNode?.blocks ?? [];
      return blocks.filter(block => block?.kind === 'text' && typeof block.text === 'string')
        .map(block => block.text.replace(/\s+/gu, ' ').trim()).join(' ').trim().slice(0, 140);
    }

    function recentAssistantTargets(snapshot) {
      const targets = [];
      for (let index = snapshot.order.length - 1; index >= 0 && targets.length < 8; index--) {
        const node = snapshot.nodes.get(snapshot.order[index]);
        const messageId = node?.kind === 'assistant-step' ? node.data.finalNode?.messageId : undefined;
        if (typeof messageId !== 'string' || messageId === '') continue;
        const preview = assistantPreview(node);
        if (preview === '') continue;
        targets.push({ messageId, preview, time: node.data.finalNode.time });
      }
      return targets;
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

    function VoiceControls({ sessionId, inputActions, locked, onActiveChange, t, status, sttLanguage, openSettings, stopAuto, activeSession }) {
      const voiceStatus = useStore(status);
      const selectedLanguage = useStore(sttLanguage);
      const [phase, setPhase] = useState('idle');
      const [message, setMessage] = useState('');
      const [pending, setPending] = useState('');
      const current = useRef(null);
      const generation = useRef(0);
      const expanded = phase !== 'idle';
      useLayoutEffect(() => { onActiveChange?.(expanded); return () => onActiveChange?.(false); }, [expanded, onActiveChange]);

      const cancel = useCallback(() => {
        generation.current++;
        const active = current.current;
        current.current = null;
        if (active) {
          clearTimeout(active.timer);
          active.abort.abort();
          void active.recording.dispose();
        }
        setPending(''); setMessage(''); setPhase('idle');
      }, []);

      const finish = useCallback(async () => {
        const active = current.current;
        if (!active || active.phase !== 'recording') return;
        active.phase = 'transcribing';
        const run = generation.current;
        clearTimeout(active.timer);
        setPhase('transcribing'); setMessage('');
        try {
          const audio = await active.recording.stop(voiceStatus.stt.maxDurationSeconds || 60);
          if (run !== generation.current) return;
          const response = await voiceFetch(`/api/local-voice/stt?language=${encodeURIComponent(selectedLanguage)}`, {
            method: 'POST', headers: { 'content-type': 'audio/wav' }, body: audio, signal: active.abort.signal,
          });
          const result = await response.json();
          if (run !== generation.current) return;
          const text = String(result.text ?? '').trim();
          if (text === '') { setMessage(t('empty')); setPhase('feedback'); return; }
          if (!inputActions.insertText(text, active.span)) {
            setPending(text); setMessage(t('conflict')); setPhase('feedback'); return;
          }
          setPhase('idle');
        } catch (error) {
          if (run !== generation.current) return;
          if (active.abort.signal.aborted) { setPhase('idle'); return; }
          setMessage(t(failureKey(error))); setPhase('feedback');
        } finally { if (run === generation.current) current.current = null; }
      }, [inputActions, selectedLanguage, t, voiceStatus.stt.maxDurationSeconds]);

      const start = useCallback(async () => {
        if (locked || current.current || !voiceStatus.stt.available) return;
        stopAuto();
        const run = ++generation.current;
        const active = {
          recording: new Recording(() => { if (current.current === active) current.current = null; }),
          abort: new AbortController(), span: inputActions.captureInsertion(), phase: 'requesting', timer: null,
        };
        current.current = active;
        setPending(''); setMessage(''); setPhase('requesting');
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        try {
          await active.recording.start(error => {
            if (run !== generation.current || current.current !== active || active.phase === 'transcribing') return;
            cancel();
            setMessage(t(failureKey(error))); setPhase('feedback');
          });
          if (run !== generation.current || current.current !== active) return;
          active.phase = 'recording'; setPhase('recording');
          active.timer = setTimeout(() => { void finish(); }, (voiceStatus.stt.maxDurationSeconds || 60) * 1000);
        } catch (error) {
          await active.recording.dispose();
          if (run === generation.current) {
            current.current = null; setMessage(t(failureKey(error))); setPhase('feedback');
          }
        }
      }, [cancel, finish, inputActions, locked, stopAuto, t, voiceStatus.stt.available, voiceStatus.stt.maxDurationSeconds]);

      useEffect(() => {
        cancel();
        stopAuto();
        activeSession.set(sessionId);
        return () => { if (activeSession.getSnapshot() === sessionId) activeSession.set(null); };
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
        h('span', { className: `${PREFIX}-message${phase === 'feedback' ? ` ${PREFIX}-feedback ${PREFIX}-error` : ''}`, title: pending || message, 'aria-live': 'polite' },
          (phase === 'requesting' || phase === 'transcribing') && icon('spinner', 14),
          phase === 'feedback' ? (pending || message) : t(phase)),
        phase === 'recording' && h('button', { type: 'button', className: `${PREFIX}-button`, 'aria-label': t('stop'), onClick: () => { void finish(); } }, icon('stop')),
        phase === 'feedback' && pending && h('button', {
          type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`, onClick: () => {
            if (inputActions.insertText(pending, inputActions.captureInsertion())) { setPending(''); setPhase('idle'); }
          },
        }, t('insert')),
        phase === 'feedback' && !pending && h('button', { type: 'button', className: `${PREFIX}-button`, 'aria-label': t('retry'), onClick: () => { void start(); } }, icon('mic')));
    }

    function SpeakAction({ sessionId, messageId, t, status, ttsLanguage, stopAuto, useChat }) {
      const voiceStatus = useStore(status);
      const selectedLanguage = useStore(ttsLanguage);
      const isLatest = useChat(snapshot => {
        for (let index = snapshot.order.length - 1; index >= 0; index--) {
          const node = snapshot.nodes.get(snapshot.order[index]);
          if (node?.kind === 'assistant-step' && node.data.finalNode?.messageId) return node.data.finalNode.messageId;
        }
        return null;
      }) === messageId;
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
            body: JSON.stringify({ sessionId, messageId, language: selectedLanguage }), signal: controller.signal,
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
      }, [messageId, selectedLanguage, sessionId, stopAuto, voiceStatus.tts.available]);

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
      if (!isLatest) return null;
      const label = phase === 'playing' || phase === 'loading' ? t('stopReading') : t('speak');
      return h('button', {
        type: 'button', className: `${PREFIX}-button ${PREFIX}-read-button`, 'aria-label': label,
        title: t(phase === 'error' ? 'playbackFailed' : label), 'aria-busy': phase === 'loading',
        disabled: !voiceStatus.tts.available,
        onClick: () => {
          if (phase === 'playing' || phase === 'loading') stop();
          else void run();
        },
      }, icon(phase === 'loading' || phase === 'playing' ? 'spinner' : 'mic', 16));
    }

    function VoiceDock({ sessionId, t, status, ttsLanguage, autoRead, setAutoRead, stopAuto, useChat }) {
      const voiceStatus = useStore(status);
      const selectedLanguage = useStore(ttsLanguage);
      const automatic = useStore(autoRead);
      const snapshot = useChat(value => value);
      const targets = React.useMemo(() => recentAssistantTargets(snapshot), [snapshot]);
      const [open, setOpen] = useState(false);
      const [phase, setPhase] = useState('idle');
      const audioRef = useRef(null);
      const abortRef = useRef(null);
      const mountedRef = useRef(true);
      const panelRef = useRef(null);
      const longPressRef = useRef(null);
      const suppressClickRef = useRef(false);
      const stop = useCallback(() => {
        latestSpeechRequest++;
        abortRef.current?.abort();
        if (audioRef.current && activeAudio === audioRef.current) stopActiveAudio();
        audioRef.current = null;
        setPhase('idle');
      }, []);
      const run = useCallback(async target => {
        if (!voiceStatus.tts.available || !target) return;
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
            body: JSON.stringify({ sessionId, messageId: target.messageId, language: selectedLanguage }), signal: controller.signal,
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
          setOpen(false);
        } catch {
          if (!controller.signal.aborted && mountedRef.current) setPhase('error');
        }
      }, [selectedLanguage, sessionId, stopAuto, voiceStatus.tts.available]);
      const toggleAuto = useCallback(value => {
        if (value) void unlockAudio();
        else stopAuto();
        setAutoRead(value);
      }, [setAutoRead, stopAuto]);
      useEffect(() => {
        mountedRef.current = true;
        const watcher = next => { if (next !== audioRef.current) setPhase('idle'); };
        audioWatchers.add(watcher);
        return () => {
          mountedRef.current = false;
          audioWatchers.delete(watcher);
          abortRef.current?.abort();
          if (longPressRef.current) clearTimeout(longPressRef.current);
          if (audioRef.current && activeAudio === audioRef.current) stopActiveAudio();
        };
      }, []);
      useEffect(() => {
        if (!open) return;
        const outside = event => { if (!panelRef.current?.contains(event.target)) setOpen(false); };
        const escape = event => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('keydown', escape);
        return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', escape); };
      }, [open]);
      const label = phase === 'playing' || phase === 'loading' ? t('stopReading') : t('readLatest');
      const dock = h('div', { className: `${PREFIX}-voice-dock`, 'data-voice-dock': true },
        h('button', {
          type: 'button', className: `${PREFIX}-button`, 'aria-label': label,
          title: t('voiceOptions'), 'aria-busy': phase === 'loading', disabled: !voiceStatus.tts.available || targets.length === 0,
          onContextMenu: event => { event.preventDefault(); setOpen(true); },
          onPointerDown: event => {
            if (event.pointerType === 'mouse') return;
            suppressClickRef.current = false;
            longPressRef.current = setTimeout(() => { suppressClickRef.current = true; setOpen(true); }, 550);
          },
          onPointerUp: () => { if (longPressRef.current) clearTimeout(longPressRef.current); },
          onPointerCancel: () => { if (longPressRef.current) clearTimeout(longPressRef.current); },
          onPointerLeave: () => { if (longPressRef.current) clearTimeout(longPressRef.current); },
          onClick: () => {
            if (suppressClickRef.current) { suppressClickRef.current = false; return; }
            if (phase === 'playing' || phase === 'loading') stop(); else void run(targets[0]);
          },
        }, icon(phase === 'loading' || phase === 'playing' ? 'spinner' : 'mic', 18)),
        h('button', {
          type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`, 'aria-label': t('autoDevice'),
          'aria-pressed': automatic, title: t('autoDevice'), disabled: !voiceStatus.tts.available,
          onClick: () => toggleAuto(!automatic),
        }, t('autoShort')),
        h('span', { className: `${PREFIX}-voice-dock-spacer` }),
        h('button', {
          type: 'button', className: `${PREFIX}-button`, 'aria-label': t('voiceOptions'), title: t('voiceOptions'),
          onClick: () => setOpen(value => !value), 'aria-expanded': open,
        }, icon('speaker', 16)));
      if (!open || typeof document === 'undefined') return dock;
      const panel = h('section', {
        ref: panelRef, className: `${PREFIX}-voice-panel`, role: 'dialog', 'aria-label': t('voiceOptions'),
      },
        h('header', null,
          h('strong', null, t('voiceDock')),
          h('button', { type: 'button', className: `${PREFIX}-button`, 'aria-label': t('closePanel'), onClick: () => setOpen(false) }, icon('close', 16))),
        h('label', null,
          h('input', { type: 'checkbox', checked: automatic, onChange: event => toggleAuto(event.target.checked) }),
          h('span', null, t('autoDevice'))),
        h('p', { className: `${PREFIX}-note` }, t('deviceOnly')),
        h('strong', { className: `${PREFIX}-note` }, t('recentResponses')),
        targets.length === 0
          ? h('p', { className: `${PREFIX}-note` }, t('noResponses'))
          : h('ul', null, targets.map((target, index) => h('li', { key: target.messageId },
              h('button', { type: 'button', title: target.preview || t('untitledResponse'), onClick: () => void run(target) },
                `${index + 1}. ${target.preview || t('untitledResponse')}`)))));
      return h(React.Fragment, null, dock, ReactDOM.createPortal ? ReactDOM.createPortal(panel, document.body) : panel);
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

    function VoiceSettings({ t, status, autoRead, setAutoRead, sttLanguage, ttsLanguage, refresh, stopAuto }) {
      const voiceStatus = useStore(status);
      const automatic = useStore(autoRead);
      const recognitionLanguage = useStore(sttLanguage);
      const synthesisLanguage = useStore(ttsLanguage);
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
            body: JSON.stringify({ text: sample, language: synthesisLanguage }), signal: controller.signal,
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
      }, [sample, stopAuto, synthesisLanguage, t, voiceStatus.tts.available]);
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
      return h('section', { className: `${PREFIX}-card` },
        h('h3', null, t('settings')),
        h(QuickStart, { t, status, refresh, token, setToken, savingToken, saveToken, tokenFeedback }),
        voiceStatus.error && h('p', { className: `${PREFIX}-callout ${PREFIX}-error`, role: 'alert' },
          `${t('statusFailed')} ${voiceStatus.error}`,
          h('button', { type: 'button', className: `${PREFIX}-button ${PREFIX}-inline`, onClick: () => { void refresh(); } }, t('retry'))),
        h('dl', { className: `${PREFIX}-status` },
          h('dt', null, t('stt')), h('dd', null, `${sttState} · ${voiceStatus.stt.name ?? 'Parakeet'}`),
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
            onChange: event => { ttsLanguage.set(event.target.value); savePreference('ttsLanguage', event.target.value); },
          }, (voiceStatus.tts.languages || ['fr', 'en', 'de', 'es', 'pt']).map(value => h('option', { key: value, value }, languageName(value))))),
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
          stt: { available: false, name: 'Parakeet', languages: ['auto'], maxDurationSeconds: 60, maxAudioBytes: 4194304 },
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
              body: JSON.stringify({ ...target, language: ttsLanguage.getSnapshot() }), signal: controller.signal,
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
          inject: () => ({ status, ttsLanguage, stopAuto }),
        }, SpeakAction));
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock', id: 'local-voice-dock', order: 20, locale: NS,
          inject: () => ({ status, ttsLanguage, autoRead, setAutoRead, stopAuto }),
        }, VoiceDock));
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: '@local/dsh-voice', locale: NS,
          inject: () => ({ status, autoRead, setAutoRead, sttLanguage, ttsLanguage, refresh, stopAuto }),
        }, VoiceSettings));
      },
    };
  },
});
