import {
  STATE_COOKIE_NAME,
  applySecurityHeaders,
  buildStateCookieHeader,
  getAuthConfig,
  getValidatedRequestOrigin,
  isAuthorizedGitHubUser,
  parseCookies,
  renderCallbackHtml,
  verifySignedState,
} from './_lib/oauth.js';

function sendCallbackHtml(res, statusCode, options) {
  const { html, csp } = renderCallbackHtml(options);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy', csp);
  res.status(statusCode).send(html);
}

/**
 * Complete GitHub authentication callback for Decap CMS.
 * Validates host/origin, verifies and immediately invalidates CSRF state cookie,
 * exchanges authorization code for token server-side, verifies allowlisted GitHub user,
 * and returns token to Decap CMS strictly via origin-checked postMessage.
 */
export async function handleCallbackRequest(
  req,
  res,
  { env = process.env, fetchImpl = globalThis.fetch, nowMs = Date.now() } = {}
) {
  applySecurityHeaders(res);

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const config = getAuthConfig(env);
  if (!config.clientId || !config.clientSecret || config.stateSecret.length < 16) {
    res.status(500).json({ error: 'Authentication server is not configured.' });
    return;
  }

  const canonicalOrigin = getValidatedRequestOrigin(req, config.allowedOrigins);
  if (!canonicalOrigin) {
    res.status(403).json({ error: 'Untrusted callback origin.' });
    return;
  }

  const isHttps = canonicalOrigin.startsWith('https://');
  // Always expire the CSRF state cookie immediately so states cannot be replayed.
  res.setHeader('Set-Cookie', buildStateCookieHeader('', { maxAgeSeconds: 0, isHttps }));

  const url = new URL(req.url || '/api/callback', canonicalOrigin);
  const oauthError = url.searchParams.get('error');
  if (oauthError) {
    sendCallbackHtml(res, 400, {
      status: 'error',
      content: { error: 'GitHub sign-in was canceled or denied.' },
      targetOrigin: canonicalOrigin,
      heading: 'Sign-In Canceled',
      message: 'GitHub sign-in was canceled or denied. You can close this window.',
    });
    return;
  }

  const code = url.searchParams.get('code') || '';
  const stateParam = url.searchParams.get('state') || '';
  const cookies = parseCookies(req.headers?.cookie || '');
  const cookieState = cookies[STATE_COOKIE_NAME] || '';

  const stateCheck = verifySignedState({
    stateParam,
    cookieState,
    secret: config.stateSecret,
    nowMs,
  });

  if (!stateCheck.valid) {
    sendCallbackHtml(res, 403, {
      status: 'error',
      content: { error: 'Invalid or expired authentication state. Please try again.' },
      targetOrigin: canonicalOrigin,
      heading: 'Authentication Rejected',
      message: 'Session verification failed or expired. Close this window and sign in again.',
    });
    return;
  }

  if (!code || code.length > 512) {
    sendCallbackHtml(res, 400, {
      status: 'error',
      content: { error: 'Missing authorization code.' },
      targetOrigin: canonicalOrigin,
      heading: 'Authentication Failed',
      message: 'Missing GitHub authorization code.',
    });
    return;
  }

  let tokenData;
  try {
    const tokenRes = await fetchImpl('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: `${canonicalOrigin}/api/callback`,
      }),
    });

    if (!tokenRes.ok) {
      throw new Error(`Token endpoint returned ${tokenRes.status}`);
    }
    tokenData = await tokenRes.json();
  } catch {
    sendCallbackHtml(res, 502, {
      status: 'error',
      content: { error: 'Failed to communicate with GitHub authentication service.' },
      targetOrigin: canonicalOrigin,
      heading: 'Authentication Error',
      message: 'Could not complete GitHub token exchange.',
    });
    return;
  }

  const accessToken = typeof tokenData?.access_token === 'string' ? tokenData.access_token : '';
  // Intentionally ignore `tokenData.refresh_token` (if GitHub App token expiration is enabled)
  // so refresh tokens never leave server memory or reach browser storage/HTML.
  if (!accessToken) {
    sendCallbackHtml(res, 401, {
      status: 'error',
      content: { error: 'GitHub did not grant an access token.' },
      targetOrigin: canonicalOrigin,
      heading: 'Authentication Failed',
      message: 'GitHub did not issue an access token. Please try again.',
    });
    return;
  }

  const githubHeaders = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${accessToken}`,
    'User-Agent': 'Portfolio-Decap-Auth',
  };

  let userData;
  try {
    const userRes = await fetchImpl('https://api.github.com/user', {
      method: 'GET',
      headers: githubHeaders,
    });
    if (!userRes.ok) {
      throw new Error(`User lookup returned ${userRes.status}`);
    }
    userData = await userRes.json();
  } catch {
    sendCallbackHtml(res, 502, {
      status: 'error',
      content: { error: 'Failed to verify GitHub account identity.' },
      targetOrigin: canonicalOrigin,
      heading: 'Verification Failed',
      message: 'Could not verify your GitHub account permissions.',
    });
    return;
  }

  if (!isAuthorizedGitHubUser(userData?.login, config.allowedUsers)) {
    sendCallbackHtml(res, 403, {
      status: 'error',
      content: { error: 'This GitHub account is not authorized to edit this portfolio.' },
      targetOrigin: canonicalOrigin,
      heading: 'Access Denied',
      message: 'Signed-in GitHub account is not on the authorized editor allowlist.',
    });
    return;
  }

  if (config.authMode === 'github_app') {
    try {
      const repoRes = await fetchImpl(`https://api.github.com/repos/${config.targetRepo}`, {
        method: 'GET',
        headers: githubHeaders,
      });
      if (!repoRes.ok) {
        throw new Error('Target repository access check failed');
      }
      const repoData = await repoRes.json();
      if (!repoData?.permissions?.push) {
        throw new Error('Missing push permission on target repository');
      }

      const instRes = await fetchImpl('https://api.github.com/user/installations?per_page=100', {
        method: 'GET',
        headers: githubHeaders,
      });
      if (!instRes.ok) {
        throw new Error('Installation listing failed');
      }
      const instData = await instRes.json();
      const installations = Array.isArray(instData?.installations) ? instData.installations : [];
      if (installations.length !== 1 || installations[0]?.repository_selection !== 'selected') {
        sendCallbackHtml(res, 403, {
          status: 'error',
          content: {
            error: `GitHub App must be installed strictly with selected-repository access to ${config.targetRepo} only.`,
          },
          targetOrigin: canonicalOrigin,
          heading: 'Repository Scope Too Broad',
          message:
            'Restrict the GitHub App installation strictly to this Portfolio repository only, then sign in again.',
        });
        return;
      }

      const instReposRes = await fetchImpl(
        `https://api.github.com/user/installations/${installations[0].id}/repositories?per_page=100`,
        {
          method: 'GET',
          headers: githubHeaders,
        }
      );
      if (!instReposRes.ok) {
        throw new Error('Installation repository check failed');
      }
      const instReposData = await instReposRes.json();
      const repos = Array.isArray(instReposData?.repositories) ? instReposData.repositories : [];
      if (
        repos.length !== 1 ||
        String(repos[0]?.full_name || '').toLowerCase() !== config.targetRepo
      ) {
        sendCallbackHtml(res, 403, {
          status: 'error',
          content: {
            error: `GitHub App installation must grant access solely to ${config.targetRepo}.`,
          },
          targetOrigin: canonicalOrigin,
          heading: 'Repository Scope Mismatch',
          message:
            'Update GitHub App installation repositories so only this Portfolio repository is selected.',
        });
        return;
      }
    } catch {
      sendCallbackHtml(res, 403, {
        status: 'error',
        content: {
          error: `Unable to verify repository-scoped GitHub App permissions for ${config.targetRepo}.`,
        },
        targetOrigin: canonicalOrigin,
        heading: 'Permission Verification Failed',
        message: 'Could not verify repository-scoped GitHub App permissions.',
      });
      return;
    }
  }

  sendCallbackHtml(res, 200, {
    status: 'success',
    content: { token: accessToken, provider: 'github' },
    targetOrigin: canonicalOrigin,
    heading: 'Signed In',
    message: 'Returning to the CMS editor…',
  });
}

export default async function handler(req, res) {
  return handleCallbackRequest(req, res);
}
