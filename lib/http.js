const NO_STORE = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

export function sendJson(res, status, value) {
  if (res.destroyed || res.writableEnded) return;
  const body = `${JSON.stringify(value)}\n`;
  res.writeHead(status, {
    ...NO_STORE,
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
  });
  res.end(body);
}

export function sendBytes(res, status, bytes, contentType = 'audio/wav', extraHeaders = {}) {
  if (res.destroyed || res.writableEnded) return;
  const body = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  res.writeHead(status, {
    ...NO_STORE,
    ...extraHeaders,
    'content-type': contentType,
    'content-length': body.byteLength,
  });
  res.end(body);
}

export function sendFailure(res, status, code) {
  sendJson(res, status, { error: { code, message: code } });
}

export async function readBody(req, maximumBytes) {
  const declared = req.headers['content-length'];
  if (declared !== undefined) {
    if (!/^\d+$/u.test(declared)) throw Object.assign(new Error('invalid length'), { status: 400 });
    if (Number(declared) > maximumBytes) throw Object.assign(new Error('too large'), { status: 413 });
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.byteLength;
    if (total > maximumBytes) throw Object.assign(new Error('too large'), { status: 413 });
    chunks.push(buffer);
  }
  return Buffer.concat(chunks, total);
}

export async function readJson(req, maximumBytes) {
  const type = String(req.headers['content-type'] ?? '').split(';', 1)[0].trim().toLowerCase();
  if (type !== 'application/json') throw Object.assign(new Error('unsupported media type'), { status: 415 });
  const body = await readBody(req, maximumBytes);
  try {
    const value = JSON.parse(body.toString('utf8'));
    if (value === null || Array.isArray(value) || typeof value !== 'object') throw new Error('not an object');
    return value;
  } catch {
    throw Object.assign(new Error('invalid json'), { status: 400 });
  }
}

/** Tie one route operation to the downstream connection lifetime. */
export function requestLifetime(req, res) {
  const controller = new AbortController();
  const abort = () => {
    if (!res.writableEnded) controller.abort(new Error('client disconnected'));
  };
  req.on('aborted', abort);
  res.on('close', abort);
  return {
    signal: controller.signal,
    dispose() {
      req.off('aborted', abort);
      res.off('close', abort);
    },
  };
}

export function errorStatus(error) {
  if (error && Number.isInteger(error.status) && error.status >= 400 && error.status <= 599) return error.status;
  if (error?.name === 'AbortError' || error?.code === 'ABORT_ERR') return 499;
  if (error?.code === 'MODEL_MISSING' || error?.code === 'MODEL_AUTH_REQUIRED' || error?.code === 'ENGINE_UNAVAILABLE') return 503;
  if (error?.code === 'INVALID_AUDIO' || error?.code === 'INVALID_REQUEST') return 400;
  return 500;
}

export function publicErrorCode(error) {
  if (error?.code === 'MODEL_AUTH_FAILED') return 'model_auth_failed';
  if (error?.code === 'STREAM_NOT_FOUND') return 'stream_not_found';
  if (error?.code === 'STREAM_BUSY' || error?.code === 'STREAM_SEQUENCE') return 'stream_conflict';
  if (error?.code === 'STREAM_LIMIT') return 'stream_limit';
  if (error?.code === 'STREAM_TOO_LARGE') return 'payload_too_large';
  if (error && Number.isInteger(error.status) && error.status >= 400 && error.status <= 599) {
    if (error.status === 404) return 'not_found';
    if (error.status === 405) return 'method_not_allowed';
    return error.status === 413 ? 'payload_too_large' : error.status === 415 ? 'unsupported_media_type' : 'invalid_request';
  }
  if (error?.name === 'AbortError' || error?.code === 'ABORT_ERR') return 'cancelled';
  if (error?.code === 'MODEL_MISSING') return 'model_missing';
  if (error?.code === 'MODEL_AUTH_REQUIRED') return 'model_auth_required';
  if (error?.code === 'ENGINE_UNAVAILABLE') return 'engine_unavailable';
  if (error?.code === 'INVALID_AUDIO') return 'invalid_audio';
  if (error?.code === 'INVALID_REQUEST') return 'invalid_request';
  return 'voice_operation_failed';
}
