const MAX_AUDIO_BYTES = 32 * 1024 * 1024;

function endpoint(value) {
  let url;
  try { url = new URL(value); } catch { throw Object.assign(new Error('invalid TTS endpoint'), { code: 'INVALID_REQUEST' }); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw Object.assign(new Error('invalid TTS endpoint protocol'), { code: 'INVALID_REQUEST' });
  if (url.username !== '' || url.password !== '') throw Object.assign(new Error('TTS endpoint credentials must not be embedded in the URL'), { code: 'INVALID_REQUEST' });
  return url;
}

async function boundedBody(response) {
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > MAX_AUDIO_BYTES) throw Object.assign(new Error('TTS response too large'), { code: 'ENGINE_FAILED' });
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_AUDIO_BYTES) throw Object.assign(new Error('TTS response too large'), { code: 'ENGINE_FAILED' });
      chunks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

function isWave(bytes) {
  return bytes.byteLength >= 44 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE';
}

export async function describe(config) {
  let available = false;
  let reason = null;
  try { endpoint(config.ttsEndpoint); available = true; } catch (error) { reason = error.message; }
  return { engine: 'openai', available, reason, endpoint: config.ttsEndpoint, languages: ['auto'], sampleRate: 24000, streaming: true };
}

export async function synthesize(config, request, signal) {
  const url = endpoint(config.ttsEndpoint);
  const timeout = AbortSignal.timeout(config.synthesisTimeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const response = await fetch(url, {
    method: 'POST',
    signal: combined,
    headers: { 'content-type': 'application/json', accept: 'audio/wav' },
    body: JSON.stringify({
      model: 'tts-1',
      input: request.text,
      voice: request.voice || config.ttsVoice || 'default',
      response_format: 'wav',
      speed: Number.isFinite(request.speed) ? request.speed : 1,
    }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw Object.assign(new Error(`TTS endpoint returned HTTP ${response.status}`), { code: 'ENGINE_FAILED' });
  }
  const bytes = await boundedBody(response);
  if (!isWave(bytes)) throw Object.assign(new Error('TTS endpoint returned invalid WAV data'), { code: 'ENGINE_FAILED' });
  return { bytes, contentType: 'audio/wav', engine: 'openai', sampleRate: 24000 };
}
