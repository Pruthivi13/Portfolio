import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STATE_COOKIE_NAME,
  createSignedState,
  verifySignedState,
} from '../api/_lib/oauth.js';
import { handleAuthRequest } from '../api/auth.js';
import { handleCallbackRequest } from '../api/callback.js';

const BASE_ENV = {
  OAUTH_CLIENT_ID: 'test-client-id',
  OAUTH_CLIENT_SECRET: 'test-client-secret-value-never-leaked',
  OAUTH_STATE_SECRET: 'super-strong-hmac-state-secret-key-32b',
  ALLOWED_ORIGIN: 'https://portfolio-ivory-sigma-60.vercel.app',
  ALLOWED_GITHUB_USERS: 'Pruthivi13',
};

function createMockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    body: null,
    headers,
    setHeader(name, value) {
      headers[name.toLowerCase()] = value;
    },
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(payload) {
      res.body = payload;
      return res;
    },
    send(payload) {
      res.body = payload;
      return res;
    },
    end(payload) {
      if (payload !== undefined) res.body = payload;
      return res;
    },
  };
  return res;
}

test('GET /api/auth redirects to GitHub with HMAC-signed HttpOnly state cookie and no broad repo scope', async () => {
  const req = {
    method: 'GET',
    url: '/api/auth?provider=github&origin=https://portfolio-ivory-sigma-60.vercel.app',
    headers: {
      host: 'portfolio-ivory-sigma-60.vercel.app',
      'x-forwarded-proto': 'https',
    },
  };
  const res = createMockRes();

  await handleAuthRequest(req, res, { env: BASE_ENV, nowMs: 1_700_000_000_000 });

  assert.equal(res.statusCode, 302);
  assert.match(res.headers['cache-control'], /no-store/);
  assert.ok(res.headers['set-cookie'].includes(`${STATE_COOKIE_NAME}=`));
  assert.ok(res.headers['set-cookie'].includes('HttpOnly'));
  assert.ok(res.headers['set-cookie'].includes('Secure'));
  assert.ok(res.headers['set-cookie'].includes('SameSite=Lax'));

  const location = new URL(res.headers.location);
  assert.equal(location.origin, 'https://github.com');
  assert.equal(location.pathname, '/login/oauth/authorize');
  assert.equal(location.searchParams.get('client_id'), BASE_ENV.OAUTH_CLIENT_ID);
  assert.equal(
    location.searchParams.get('redirect_uri'),
    'https://portfolio-ivory-sigma-60.vercel.app/api/callback'
  );
  // GitHub App mode omits scope so installation repo scope applies; never broad `repo`
  assert.equal(location.searchParams.get('scope'), null);
});

test('GET /api/auth classic oauth_app mode restricts scope strictly to public_repo', async () => {
  const req = {
    method: 'GET',
    url: '/api/auth?provider=github',
    headers: {
      host: 'portfolio-ivory-sigma-60.vercel.app',
      'x-forwarded-proto': 'https',
    },
  };
  const res = createMockRes();
  await handleAuthRequest(req, res, {
    env: { ...BASE_ENV, GITHUB_OAUTH_MODE: 'oauth_app', GITHUB_OAUTH_SCOPE: 'repo' },
  });

  const location = new URL(res.headers.location);
  assert.equal(location.searchParams.get('scope'), 'public_repo');
});

test('auth endpoint rejects untrusted host, untrusted origin param, invalid provider, and non-GET', async () => {
  const untrustedHostRes = createMockRes();
  await handleAuthRequest(
    {
      method: 'GET',
      url: '/api/auth',
      headers: { host: 'evil.example.com', 'x-forwarded-proto': 'https' },
    },
    untrustedHostRes,
    { env: BASE_ENV }
  );
  assert.equal(untrustedHostRes.statusCode, 403);

  const untrustedOriginRes = createMockRes();
  await handleAuthRequest(
    {
      method: 'GET',
      url: '/api/auth?origin=https://evil.example.com',
      headers: { host: 'portfolio-ivory-sigma-60.vercel.app', 'x-forwarded-proto': 'https' },
    },
    untrustedOriginRes,
    { env: BASE_ENV }
  );
  assert.equal(untrustedOriginRes.statusCode, 403);

  const badProviderRes = createMockRes();
  await handleAuthRequest(
    {
      method: 'GET',
      url: '/api/auth?provider=gitlab',
      headers: { host: 'portfolio-ivory-sigma-60.vercel.app', 'x-forwarded-proto': 'https' },
    },
    badProviderRes,
    { env: BASE_ENV }
  );
  assert.equal(badProviderRes.statusCode, 400);

  const postRes = createMockRes();
  await handleAuthRequest(
    { method: 'POST', url: '/api/auth', headers: { host: 'portfolio-ivory-sigma-60.vercel.app' } },
    postRes,
    { env: BASE_ENV }
  );
  assert.equal(postRes.statusCode, 405);
});

test('verifySignedState rejects missing, null, tampered, mismatched, and expired states', () => {
  const now = 1_700_000_000_000;
  const valid = createSignedState({ secret: BASE_ENV.OAUTH_STATE_SECRET, nowMs: now });

  assert.equal(
    verifySignedState({
      stateParam: valid,
      cookieState: valid,
      secret: BASE_ENV.OAUTH_STATE_SECRET,
      nowMs: now + 60_000,
    }).valid,
    true
  );

  assert.equal(
    verifySignedState({
      stateParam: 'null',
      cookieState: 'null',
      secret: BASE_ENV.OAUTH_STATE_SECRET,
      nowMs: now,
    }).valid,
    false
  );

  assert.equal(
    verifySignedState({
      stateParam: valid,
      cookieState: valid + 'tampered',
      secret: BASE_ENV.OAUTH_STATE_SECRET,
      nowMs: now,
    }).valid,
    false
  );

  assert.equal(
    verifySignedState({
      stateParam: valid,
      cookieState: valid,
      secret: BASE_ENV.OAUTH_STATE_SECRET,
      nowMs: now + 6 * 60_000,
    }).reason,
    'expired_state'
  );
});

test('GET /api/callback rejects unauthorized GitHub users without leaking token and clears state cookie', async () => {
  const now = 1_700_000_000_000;
  const state = createSignedState({ secret: BASE_ENV.OAUTH_STATE_SECRET, nowMs: now });

  const mockFetch = async (url) => {
    if (url.includes('/login/oauth/access_token')) {
      return new Response(
        JSON.stringify({
          access_token: 'ghu_mock_secret_token',
          refresh_token: 'ghr_mock_refresh_token_never_exposed',
        }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({ login: 'some-other-user' }), { status: 200 });
  };

  const res = createMockRes();
  await handleCallbackRequest(
    {
      method: 'GET',
      url: `/api/callback?code=valid-code&state=${encodeURIComponent(state)}`,
      headers: {
        host: 'portfolio-ivory-sigma-60.vercel.app',
        'x-forwarded-proto': 'https',
        cookie: `${STATE_COOKIE_NAME}=${encodeURIComponent(state)}`,
      },
    },
    res,
    { env: BASE_ENV, fetchImpl: mockFetch, nowMs: now + 10_000 }
  );

  assert.equal(res.statusCode, 403);
  assert.ok(res.headers['set-cookie'].includes('Max-Age=0'));
  assert.ok(!res.body.includes('ghu_mock_secret_token'));
  assert.ok(!res.body.includes('ghr_mock_refresh_token_never_exposed'));
  assert.ok(!res.body.includes(BASE_ENV.OAUTH_CLIENT_SECRET));
  assert.ok(res.body.includes('Access Denied'));
});

test('GET /api/callback rejects GitHub App tokens with broad repository selection and omits refresh tokens', async () => {
  const now = 1_700_000_000_000;
  const state = createSignedState({ secret: BASE_ENV.OAUTH_STATE_SECRET, nowMs: now });

  const mockFetchBroad = async (url) => {
    if (url.includes('/login/oauth/access_token')) {
      return new Response(
        JSON.stringify({
          access_token: 'ghu_broad_token',
          refresh_token: 'ghr_broad_refresh',
        }),
        { status: 200 }
      );
    }
    if (url === 'https://api.github.com/user') {
      return new Response(JSON.stringify({ login: 'Pruthivi13' }), { status: 200 });
    }
    if (url === 'https://api.github.com/repos/pruthivi13/portfolio') {
      return new Response(JSON.stringify({ permissions: { push: true } }), { status: 200 });
    }
    if (url.startsWith('https://api.github.com/user/installations')) {
      return new Response(
        JSON.stringify({ installations: [{ id: 99, repository_selection: 'all' }] }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({}), { status: 404 });
  };

  const res = createMockRes();
  await handleCallbackRequest(
    {
      method: 'GET',
      url: `/api/callback?code=valid-code&state=${encodeURIComponent(state)}`,
      headers: {
        host: 'portfolio-ivory-sigma-60.vercel.app',
        'x-forwarded-proto': 'https',
        cookie: `${STATE_COOKIE_NAME}=${encodeURIComponent(state)}`,
      },
    },
    res,
    { env: BASE_ENV, fetchImpl: mockFetchBroad, nowMs: now + 10_000 }
  );

  assert.equal(res.statusCode, 403);
  assert.ok(!res.body.includes('ghu_broad_token'));
  assert.ok(!res.body.includes('ghr_broad_refresh'));
  assert.ok(res.body.includes('Repository Scope Too Broad'));
});

test('GET /api/callback accepts repo-scoped Pruthivi13 token, discards refresh_token, sets strict CSP/no-store, and avoids wildcard postMessage', async () => {
  const now = 1_700_000_000_000;
  const state = createSignedState({ secret: BASE_ENV.OAUTH_STATE_SECRET, nowMs: now });

  const mockFetch = async (url) => {
    if (url.includes('/login/oauth/access_token')) {
      return new Response(
        JSON.stringify({
          access_token: 'ghu_allowed_token_123',
          expires_in: 28800,
          refresh_token: 'ghr_secret_refresh_token_must_stay_server_side',
          refresh_token_expires_in: 15811200,
        }),
        { status: 200 }
      );
    }
    if (url === 'https://api.github.com/user') {
      return new Response(JSON.stringify({ login: 'Pruthivi13' }), { status: 200 });
    }
    if (url === 'https://api.github.com/repos/pruthivi13/portfolio') {
      return new Response(JSON.stringify({ permissions: { push: true } }), { status: 200 });
    }
    if (url === 'https://api.github.com/user/installations?per_page=100') {
      return new Response(
        JSON.stringify({ installations: [{ id: 42, repository_selection: 'selected' }] }),
        { status: 200 }
      );
    }
    if (url === 'https://api.github.com/user/installations/42/repositories?per_page=100') {
      return new Response(
        JSON.stringify({
          total_count: 1,
          repositories: [{ full_name: 'Pruthivi13/Portfolio' }],
        }),
        { status: 200 }
      );
    }
    return new Response(JSON.stringify({}), { status: 404 });
  };

  const res = createMockRes();
  await handleCallbackRequest(
    {
      method: 'GET',
      url: `/api/callback?code=valid-code&state=${encodeURIComponent(state)}`,
      headers: {
        host: 'portfolio-ivory-sigma-60.vercel.app',
        'x-forwarded-proto': 'https',
        cookie: `${STATE_COOKIE_NAME}=${encodeURIComponent(state)}`,
      },
    },
    res,
    { env: BASE_ENV, fetchImpl: mockFetch, nowMs: now + 10_000 }
  );

  assert.equal(res.statusCode, 200);
  assert.match(res.headers['cache-control'], /no-store/);
  assert.equal(res.headers['x-frame-options'], 'DENY');
  assert.ok(res.headers['content-security-policy'].includes("script-src 'nonce-"));
  assert.ok(res.headers['set-cookie'].includes('Max-Age=0'));
  assert.ok(res.body.includes('"https://portfolio-ivory-sigma-60.vercel.app"'));
  assert.ok(!res.body.includes('ghr_secret_refresh_token_must_stay_server_side'));
  assert.ok(!res.body.includes('refresh_token'));
  assert.ok(!res.body.includes(", '*')"));
  assert.ok(!res.body.includes(', "*")'));
  assert.ok(!res.body.includes(BASE_ENV.OAUTH_CLIENT_SECRET));
  assert.ok(!res.body.includes(BASE_ENV.OAUTH_STATE_SECRET));
});

test('structured auth logging emits distinct sanitized codes and strips sensitive keys', async () => {
  const { logAuthEvent } = await import('../api/_lib/oauth.js');
  const entries = [];
  const mockLogger = {
    info: (m) => entries.push(JSON.parse(m)),
    warn: (m) => entries.push(JSON.parse(m)),
    error: (m) => entries.push(JSON.parse(m)),
  };

  logAuthEvent(mockLogger, 'error', {
    endpoint: 'callback',
    code: 'GITHUB_TOKEN_EXCHANGE_REJECTED',
    status: 401,
    githubError: 'incorrect_client_credentials',
    access_token: 'ghu_never_log',
    refresh_token: 'ghr_never_log',
    clientSecret: 'secret_never_log',
    authorizationCode: 'code_never_log',
    cookie: 'cookie_never_log',
    rawBody: '{"secret":"no"}',
    arbitraryCustomField: 'must_not_appear',
  });

  // Also test unlisted arbitrary strings passed under allowlisted keys
  logAuthEvent(mockLogger, 'error', {
    endpoint: 'callback',
    code: 'GITHUB_TOKEN_EXCHANGE_REJECTED',
    status: 401,
    githubError: 'ghu_leaked_secret_string',
    errorName: 'SecretInjectedError',
  });

  assert.equal(entries.length, 2);
  const entry = entries[0];
  assert.equal(entry.code, 'GITHUB_TOKEN_EXCHANGE_REJECTED');
  assert.equal(entry.status, 401);
  assert.equal(entry.githubError, 'incorrect_client_credentials');
  assert.equal(entries[1].githubError, 'unknown_github_error');
  assert.equal(entries[1].errorName, 'UnexpectedError');
  const serialized = JSON.stringify(entries);
  for (const forbidden of [
    'ghu_never_log',
    'ghr_never_log',
    'secret_never_log',
    'code_never_log',
    'cookie_never_log',
    'rawBody',
    'must_not_appear',
    'ghu_leaked_secret_string',
    'SecretInjectedError',
  ]) {
    assert.ok(!serialized.includes(forbidden), `Sensitive or unlisted value leaked: ${forbidden}`);
  }
});

test('GET /api/callback logs sanitized GitHub error on token exchange rejection without leaking code or secret', async () => {
  const now = 1_700_000_000_000;
  const state = createSignedState({ secret: BASE_ENV.OAUTH_STATE_SECRET, nowMs: now });
  const logs = [];
  const mockLogger = {
    info: (m) => logs.push(JSON.parse(m)),
    warn: (m) => logs.push(JSON.parse(m)),
    error: (m) => logs.push(JSON.parse(m)),
  };

  const mockFetch = async () =>
    new Response(
      JSON.stringify({
        error: 'incorrect_client_credentials',
        error_description: 'The client_id and/or client_secret passed are incorrect.',
      }),
      { status: 200 }
    );

  const res = createMockRes();
  await handleCallbackRequest(
    {
      method: 'GET',
      url: `/api/callback?code=secret-auth-code-xyz&state=${encodeURIComponent(state)}`,
      headers: {
        host: 'portfolio-ivory-sigma-60.vercel.app',
        'x-forwarded-proto': 'https',
        cookie: `${STATE_COOKIE_NAME}=${encodeURIComponent(state)}`,
      },
    },
    res,
    { env: BASE_ENV, fetchImpl: mockFetch, nowMs: now + 10_000, logger: mockLogger }
  );

  assert.equal(res.statusCode, 401);
  assert.ok(res.body.includes('Reference: GITHUB_TOKEN_EXCHANGE_REJECTED'));
  const logged = logs.find((e) => e.code === 'GITHUB_TOKEN_EXCHANGE_REJECTED');
  assert.ok(logged);
  assert.equal(logged.githubError, 'incorrect_client_credentials');
  const allLogStr = JSON.stringify(logs);
  assert.ok(!allLogStr.includes('secret-auth-code-xyz'));
  assert.ok(!allLogStr.includes(BASE_ENV.OAUTH_CLIENT_SECRET));
  assert.ok(!allLogStr.includes(BASE_ENV.OAUTH_STATE_SECRET));
});

test('GET /api/callback logs distinct installation HTTP failure code cleanly', async () => {
  const now = 1_700_000_000_000;
  const state = createSignedState({ secret: BASE_ENV.OAUTH_STATE_SECRET, nowMs: now });
  const logs = [];
  const mockLogger = {
    info: (m) => logs.push(JSON.parse(m)),
    warn: (m) => logs.push(JSON.parse(m)),
    error: (m) => logs.push(JSON.parse(m)),
  };

  const mockFetch = async (url) => {
    if (url.includes('/login/oauth/access_token')) {
      return new Response(JSON.stringify({ access_token: 'ghu_tok_123' }), { status: 200 });
    }
    if (url === 'https://api.github.com/user') {
      return new Response(JSON.stringify({ login: 'Pruthivi13' }), { status: 200 });
    }
    if (url === 'https://api.github.com/repos/pruthivi13/portfolio') {
      return new Response(JSON.stringify({ permissions: { push: true } }), { status: 200 });
    }
    if (url.startsWith('https://api.github.com/user/installations')) {
      return new Response(JSON.stringify({ message: 'Forbidden' }), { status: 403 });
    }
    return new Response('{}', { status: 404 });
  };

  const res = createMockRes();
  await handleCallbackRequest(
    {
      method: 'GET',
      url: `/api/callback?code=valid-code&state=${encodeURIComponent(state)}`,
      headers: {
        host: 'portfolio-ivory-sigma-60.vercel.app',
        'x-forwarded-proto': 'https',
        cookie: `${STATE_COOKIE_NAME}=${encodeURIComponent(state)}`,
      },
    },
    res,
    { env: BASE_ENV, fetchImpl: mockFetch, nowMs: now + 10_000, logger: mockLogger }
  );

  assert.equal(res.statusCode, 403);
  assert.ok(res.body.includes('Reference: GITHUB_APP_INSTALLATIONS_FETCH_FAILED'));
  const logged = logs.find((e) => e.code === 'GITHUB_APP_INSTALLATIONS_FETCH_FAILED');
  assert.ok(logged);
  assert.equal(logged.githubStatus, 403);
  assert.ok(!JSON.stringify(logs).includes('ghu_tok_123'));
});
