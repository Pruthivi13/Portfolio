import {
  applySecurityHeaders,
  buildStateCookieHeader,
  createSignedState,
  getAuthConfig,
  getValidatedRequestOrigin,
  isAllowedOriginParam,
  logAuthEvent,
} from './_lib/oauth.js';

/**
 * Start GitHub authentication flow for Decap CMS.
 * Validates host/origin, generates HMAC-signed short-lived CSRF state,
 * stores it in an HttpOnly cookie, and redirects to GitHub.
 */
export async function handleAuthRequest(
  req,
  res,
  { env = process.env, nowMs = Date.now(), logger = console } = {}
) {
  applySecurityHeaders(res);

  try {
    if (req.method !== 'GET') {
      logAuthEvent(logger, 'warn', {
        endpoint: 'auth',
        code: 'AUTH_METHOD_NOT_ALLOWED',
        status: 405,
      });
      res.setHeader('Allow', 'GET');
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    const config = getAuthConfig(env);
    if (!config.clientId || !config.clientSecret || config.stateSecret.length < 16) {
      logAuthEvent(logger, 'error', {
        endpoint: 'auth',
        code: 'OAUTH_CONFIG_INVALID',
        status: 500,
        hasClientId: Boolean(config.clientId),
        hasClientSecret: Boolean(config.clientSecret),
        hasValidStateSecret: config.stateSecret.length >= 16,
      });
      res.status(500).json({ error: 'Authentication server is not configured.' });
      return;
    }

    const canonicalOrigin = getValidatedRequestOrigin(req, config.allowedOrigins);
    if (!canonicalOrigin) {
      logAuthEvent(logger, 'warn', {
        endpoint: 'auth',
        code: 'ORIGIN_VALIDATION_FAILED',
        status: 403,
        hasHost: Boolean(req?.headers?.['x-forwarded-host'] || req?.headers?.host),
      });
      res.status(403).json({ error: 'Untrusted request origin.' });
      return;
    }

    const url = new URL(req.url || '/api/auth', canonicalOrigin);
    const provider = url.searchParams.get('provider');
    if (provider && provider !== 'github') {
      logAuthEvent(logger, 'warn', {
        endpoint: 'auth',
        code: 'UNSUPPORTED_PROVIDER',
        status: 400,
        provider: 'unsupported',
      });
      res.status(400).json({ error: 'Unsupported authentication provider.' });
      return;
    }

    const requestedOrigin = url.searchParams.get('origin');
    if (!isAllowedOriginParam(requestedOrigin, canonicalOrigin)) {
      logAuthEvent(logger, 'warn', {
        endpoint: 'auth',
        code: 'ORIGIN_PARAM_MISMATCH',
        status: 403,
      });
      res.status(403).json({ error: 'Untrusted origin parameter.' });
      return;
    }

    const state = createSignedState({ secret: config.stateSecret, nowMs });
    const isHttps = canonicalOrigin.startsWith('https://');
    res.setHeader('Set-Cookie', buildStateCookieHeader(state, { maxAgeSeconds: 300, isHttps }));

    const authorizeUrl = new URL('https://github.com/login/oauth/authorize');
    authorizeUrl.searchParams.set('client_id', config.clientId);
    authorizeUrl.searchParams.set('redirect_uri', `${canonicalOrigin}/api/callback`);
    authorizeUrl.searchParams.set('state', state);
    if (config.scope) {
      authorizeUrl.searchParams.set('scope', config.scope);
    }

    logAuthEvent(logger, 'info', {
      endpoint: 'auth',
      code: 'AUTH_REDIRECT_STARTED',
      status: 302,
      authMode: config.authMode,
    });

    res.setHeader('Location', authorizeUrl.toString());
    res.status(302).end();
  } catch (err) {
    logAuthEvent(logger, 'error', {
      endpoint: 'auth',
      code: 'OAUTH_UNEXPECTED_ERROR',
      status: 500,
      errorName: err?.name || 'Error',
    });
    res.status(500).json({ error: 'Authentication initiation failed.' });
  }
}

export default async function handler(req, res) {
  return handleAuthRequest(req, res);
}
