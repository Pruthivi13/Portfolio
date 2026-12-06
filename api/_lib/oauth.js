import crypto from 'node:crypto';

export const STATE_COOKIE_NAME = 'decap_oauth_state';
export const STATE_TTL_MS = 5 * 60 * 1000;
export const DEFAULT_ALLOWED_ORIGIN = 'https://portfolio-ivory-sigma-60.vercel.app';
export const DEFAULT_ALLOWED_USERS = ['pruthivi13'];
export const DEFAULT_TARGET_REPO = 'pruthivi13/portfolio';

const ALLOWED_DIAGNOSTIC_KEYS = new Set([
  'hasClientId',
  'hasClientSecret',
  'hasValidStateSecret',
  'hasHost',
  'provider',
  'authMode',
  'reason',
  'hasStateParam',
  'hasStateCookie',
  'hasQueryCode',
  'githubStatus',
  'githubError',
  'errorName',
  'hasLogin',
  'hasPushPermission',
  'installationCount',
  'repositorySelection',
  'repoCount',
  'matchesTargetRepo',
]);

const ALLOWED_ENUM_VALUES = {
  provider: new Set(['github', 'unsupported']),
  authMode: new Set(['github_app', 'oauth_app']),
  reason: new Set([
    'missing_state',
    'state_mismatch',
    'malformed_state',
    'future_state',
    'expired_state',
    'invalid_signature',
  ]),
  repositorySelection: new Set(['selected', 'all', 'none']),
  errorName: new Set([
    'Error',
    'TypeError',
    'SyntaxError',
    'AbortError',
    'FetchError',
    'TimeoutError',
    'UnexpectedError',
  ]),
  githubError: new Set([
    'access_denied',
    'application_suspended',
    'bad_verification_code',
    'incorrect_client_credentials',
    'invalid_client',
    'invalid_grant',
    'invalid_request',
    'interaction_required',
    'login_required',
    'missing_access_token',
    'redirect_uri_mismatch',
    'server_error',
    'temporarily_unavailable',
    'unauthorized_client',
    'unsupported_grant_type',
    'unverified_user_email',
    'unknown_github_error',
  ]),
};

/**
 * Map GitHub OAuth error codes strictly to known identifiers so arbitrary
 * strings can never enter server logs.
 */
export function sanitizeIdentifier(value, { kind = 'githubError' } = {}) {
  const allowSet = ALLOWED_ENUM_VALUES[kind];
  if (typeof value !== 'string') {
    return kind === 'githubError' ? 'unknown_github_error' : null;
  }
  const normalized = value.trim().toLowerCase();
  if (kind === 'errorName') {
    const exactName = value.trim();
    return ALLOWED_ENUM_VALUES.errorName.has(exactName) ? exactName : 'UnexpectedError';
  }
  if (allowSet && allowSet.has(normalized)) {
    return normalized;
  }
  if (kind === 'githubError') return 'unknown_github_error';
  if (kind === 'provider') return 'unsupported';
  if (kind === 'repositorySelection') return 'none';
  return null;
}

/**
 * Emit structured JSON diagnostics to Vercel Runtime Logs using strict field
 * and value allowlists so secrets, tokens, codes, cookies, or raw strings
 * can never leak via keys or values.
 */
export function logAuthEvent(
  logger,
  level,
  { endpoint, code, status, ...meta } = {}
) {
  const safeMeta = {};
  for (const [key, val] of Object.entries(meta)) {
    if (!ALLOWED_DIAGNOSTIC_KEYS.has(key) || val === undefined) continue;
    if (typeof val === 'boolean') {
      safeMeta[key] = val;
    } else if (typeof val === 'number' && Number.isFinite(val)) {
      safeMeta[key] = val;
    } else if (typeof val === 'string') {
      if (key in ALLOWED_ENUM_VALUES) {
        const mapped = sanitizeIdentifier(val, { kind: key });
        if (mapped !== null) safeMeta[key] = mapped;
      }
    }
  }

  const safeEndpoint = endpoint === 'auth' || endpoint === 'callback' ? endpoint : 'unknown';
  const safeCode =
    typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? code : 'OAUTH_UNSPECIFIED';
  const safeStatus = typeof status === 'number' && Number.isInteger(status) ? status : 500;

  const entry = JSON.stringify({
    scope: 'decap-cms-auth',
    endpoint: safeEndpoint,
    code: safeCode,
    status: safeStatus,
    ...safeMeta,
  });

  const target = logger || console;
  if (level === 'error' && typeof target.error === 'function') {
    target.error(entry);
  } else if (level === 'warn' && typeof target.warn === 'function') {
    target.warn(entry);
  } else if (typeof target.info === 'function') {
    target.info(entry);
  }
}

/**
 * Parse comma-separated environment values into trimmed entries.
 */
export function parseEnvList(value, { lowercase = false } = {}) {
  if (typeof value !== 'string' || !value.trim()) return [];
  return value
    .split(',')
    .map((item) => {
      const trimmed = item.trim();
      return lowercase ? trimmed.toLowerCase() : trimmed;
    })
    .filter(Boolean);
}

/**
 * Normalize an origin string (protocol + host only), returning null if invalid.
 */
export function normalizeOrigin(rawOrigin) {
  if (typeof rawOrigin !== 'string' || !rawOrigin.trim()) return null;
  try {
    const parsed = new URL(rawOrigin.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.pathname !== '/' || parsed.search || parsed.hash) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Read and validate server-side authentication configuration from environment.
 */
export function getAuthConfig(env = process.env) {
  const clientId = typeof env.OAUTH_CLIENT_ID === 'string' ? env.OAUTH_CLIENT_ID.trim() : '';
  const clientSecret =
    typeof env.OAUTH_CLIENT_SECRET === 'string' ? env.OAUTH_CLIENT_SECRET.trim() : '';
  const stateSecret =
    typeof env.OAUTH_STATE_SECRET === 'string' ? env.OAUTH_STATE_SECRET.trim() : '';

  const configuredOrigins = parseEnvList(env.ALLOWED_ORIGIN)
    .map((origin) => normalizeOrigin(origin))
    .filter(Boolean);
  const allowedOrigins =
    configuredOrigins.length > 0 ? configuredOrigins : [DEFAULT_ALLOWED_ORIGIN];

  const configuredUsers = parseEnvList(env.ALLOWED_GITHUB_USERS, { lowercase: true });
  const allowedUsers =
    configuredUsers.length > 0 ? configuredUsers : DEFAULT_ALLOWED_USERS;

  const authModeRaw =
    typeof env.GITHUB_OAUTH_MODE === 'string'
      ? env.GITHUB_OAUTH_MODE.trim().toLowerCase()
      : 'github_app';
  const authMode = authModeRaw === 'oauth_app' ? 'oauth_app' : 'github_app';

  const requestedScope =
    typeof env.GITHUB_OAUTH_SCOPE === 'string' ? env.GITHUB_OAUTH_SCOPE.trim() : '';
  // GitHub Apps enforce repository permissions directly and ignore OAuth scopes.
  // For classic OAuth Apps on a public repo, restrict to public_repo.
  const scope =
    authMode === 'oauth_app' ? (requestedScope === 'public_repo' ? 'public_repo' : 'public_repo') : '';

  const targetRepoRaw =
    typeof env.GITHUB_TARGET_REPO === 'string' && env.GITHUB_TARGET_REPO.trim()
      ? env.GITHUB_TARGET_REPO.trim().toLowerCase()
      : DEFAULT_TARGET_REPO;

  return {
    clientId,
    clientSecret,
    stateSecret,
    allowedOrigins,
    allowedUsers,
    authMode,
    scope,
    targetRepo: targetRepoRaw,
  };
}

/**
 * Validate incoming Host / X-Forwarded-Host against explicit ALLOWED_ORIGIN allowlist.
 * Returns the canonical allowed origin string or null if untrusted.
 */
export function getValidatedRequestOrigin(req, allowedOrigins) {
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0) return null;

  const rawForwardedHost = req?.headers?.['x-forwarded-host'];
  const rawHost = req?.headers?.host;
  const hostHeader = (
    Array.isArray(rawForwardedHost)
      ? rawForwardedHost[0]
      : rawForwardedHost || (Array.isArray(rawHost) ? rawHost[0] : rawHost) || ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (!hostHeader) return null;

  const rawProto = req?.headers?.['x-forwarded-proto'];
  const protoHeader = (Array.isArray(rawProto) ? rawProto[0] : rawProto || 'https')
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (protoHeader !== 'https' && protoHeader !== 'http') return null;

  const candidate = normalizeOrigin(`${protoHeader}://${hostHeader}`);
  if (!candidate) return null;

  return allowedOrigins.includes(candidate) ? candidate : null;
}

/**
 * Validate optional `origin` / `redirect` query parameter from CMS popup request.
 */
export function isAllowedOriginParam(value, canonicalOrigin) {
  if (!value) return true;
  const normalized = normalizeOrigin(value);
  return Boolean(normalized && normalized === canonicalOrigin);
}

/**
 * Generate a constant-time-comparable HMAC-SHA256 signature over payload.
 */
function signPayload(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

function timingSafeStringEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

/**
 * Create short-lived, cryptographically signed OAuth CSRF state token.
 */
export function createSignedState({ secret, nowMs = Date.now() }) {
  if (typeof secret !== 'string' || secret.length < 16) {
    throw new Error('OAUTH_STATE_SECRET must be at least 16 characters');
  }
  const nonce = crypto.randomBytes(24).toString('base64url');
  const payload = `${nonce}.${nowMs}`;
  const signature = signPayload(payload, secret);
  return `${payload}.${signature}`;
}

/**
 * Verify query `state` matches cookie `state`, has valid HMAC signature, and is not expired.
 */
export function verifySignedState({
  stateParam,
  cookieState,
  secret,
  nowMs = Date.now(),
  maxAgeMs = STATE_TTL_MS,
}) {
  if (
    typeof stateParam !== 'string' ||
    typeof cookieState !== 'string' ||
    typeof secret !== 'string' ||
    secret.length < 16 ||
    !stateParam ||
    !cookieState ||
    stateParam.length > 512 ||
    cookieState.length > 512
  ) {
    return { valid: false, reason: 'missing_state' };
  }

  if (!timingSafeStringEqual(stateParam, cookieState)) {
    return { valid: false, reason: 'state_mismatch' };
  }

  const parts = stateParam.split('.');
  if (parts.length !== 3) {
    return { valid: false, reason: 'malformed_state' };
  }

  const [nonce, issuedAtRaw, signature] = parts;
  if (!nonce || !issuedAtRaw || !signature || !/^\d+$/.test(issuedAtRaw)) {
    return { valid: false, reason: 'malformed_state' };
  }

  const issuedAtMs = Number(issuedAtRaw);
  if (!Number.isFinite(issuedAtMs)) {
    return { valid: false, reason: 'malformed_state' };
  }

  if (issuedAtMs > nowMs + 30_000) {
    return { valid: false, reason: 'future_state' };
  }

  if (nowMs - issuedAtMs > maxAgeMs) {
    return { valid: false, reason: 'expired_state' };
  }

  const expectedSig = signPayload(`${nonce}.${issuedAtRaw}`, secret);
  if (!timingSafeStringEqual(signature, expectedSig)) {
    return { valid: false, reason: 'invalid_signature' };
  }

  return { valid: true };
}

/**
 * Parse Cookie header safely into key-value object.
 */
export function parseCookies(cookieHeader) {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

/**
 * Format HttpOnly CSRF state cookie header scoped to /api/callback.
 */
export function buildStateCookieHeader(value, { maxAgeSeconds = 300, isHttps = true } = {}) {
  const attributes = [
    `${STATE_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/callback',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    attributes.splice(2, 0, 'Secure');
  }
  return attributes.join('; ');
}

/**
 * Enforce single/allowlisted GitHub username authorization.
 */
export function isAuthorizedGitHubUser(login, allowedUsers) {
  if (typeof login !== 'string' || !login.trim()) return false;
  if (!Array.isArray(allowedUsers) || allowedUsers.length === 0) return false;
  const normalized = login.trim().toLowerCase();
  return allowedUsers.includes(normalized);
}

/**
 * Apply strict no-store and security headers to all auth endpoints.
 */
export function applySecurityHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Build callback HTML delivering Decap postMessage strictly to validated targetOrigin.
 * Uses nonce-protected script and never passes wildcard '*' as postMessage targetOrigin.
 */
export function renderCallbackHtml({
  status,
  content,
  targetOrigin,
  heading,
  message,
  diagnosticCode,
  cspNonce = crypto.randomBytes(16).toString('base64'),
}) {
  const safeStatus = status === 'success' ? 'success' : 'error';
  const serializedContent = JSON.stringify(content).replace(/</g, '\\u003c');
  const serializedOrigin = JSON.stringify(targetOrigin).replace(/</g, '\\u003c');
  const statusText = safeStatus === 'success' ? 'Authentication Complete' : 'Authentication Failed';
  const safeDiagnosticCode =
    typeof diagnosticCode === 'string' && /^[A-Z0-9_]+$/.test(diagnosticCode)
      ? diagnosticCode
      : '';

  const csp = [
    "default-src 'none'",
    `script-src 'nonce-${cspNonce}'`,
    "style-src 'nonce-" + cspNonce + "'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(statusText)}</title>
  <style nonce="${cspNonce}">
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: #0f0f0f;
      color: #f5f5f5;
      display: grid;
      place-items: center;
      min-height: 100vh;
      margin: 0;
      padding: 24px;
      text-align: center;
    }
    main {
      max-width: 420px;
      border: 2px solid #444;
      padding: 24px;
      background: #1a1a1a;
    }
    h1 { font-size: 1.125rem; margin: 0 0 8px; }
    p { font-size: 0.95rem; color: #cfcfcf; margin: 0 0 16px; line-height: 1.5; }
    button {
      background: #f5f5f5;
      color: #0f0f0f;
      border: 2px solid #f5f5f5;
      padding: 10px 18px;
      font-weight: 600;
      cursor: pointer;
      min-height: 44px;
    }
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(heading || statusText)}</h1>
    <p id="status-msg">${escapeHtml(message || 'Completing sign-in…')}</p>
    ${safeDiagnosticCode ? `<p class="diag-code">Reference: ${escapeHtml(safeDiagnosticCode)}</p>` : ''}
    <button type="button" id="close-btn">Close window</button>
  </main>
  <script nonce="${cspNonce}">
    (function() {
      var closeBtn = document.getElementById('close-btn');
      if (closeBtn) {
        closeBtn.addEventListener('click', function() { window.close(); });
      }
      var targetOrigin = ${serializedOrigin};
      var payload = ${serializedContent};
      var resultStatus = ${JSON.stringify(safeStatus)};
      if (!window.opener || !targetOrigin) {
        var msgEl = document.getElementById('status-msg');
        if (msgEl) msgEl.textContent = 'Return to the admin tab to continue.';
        return;
      }

      function onHandshake(event) {
        if (event.source !== window.opener) return;
        if (event.origin !== targetOrigin) return;
        if (event.data !== 'authorizing:github') return;
        window.removeEventListener('message', onHandshake, false);
        window.opener.postMessage(
          'authorization:github:' + resultStatus + ':' + JSON.stringify(payload),
          targetOrigin
        );
        window.close();
      }

      window.addEventListener('message', onHandshake, false);
      window.opener.postMessage('authorizing:github', targetOrigin);
    })();
  </script>
</body>
</html>`;

  return { html, csp };
}
