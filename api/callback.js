import {
  STATE_COOKIE_NAME,
  applySecurityHeaders,
  buildStateCookieHeader,
  getAuthConfig,
  getValidatedRequestOrigin,
  isAuthorizedGitHubUser,
  logAuthEvent,
  parseCookies,
  renderCallbackHtml,
  sanitizeIdentifier,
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
 * validates repository-scoped GitHub App installation, and returns token strictly
 * via origin-checked postMessage.
 */
export async function handleCallbackRequest(
  req,
  res,
  { env = process.env, fetchImpl = globalThis.fetch, nowMs = Date.now(), logger = console } = {}
) {
  applySecurityHeaders(res);

  try {
    if (req.method !== 'GET') {
      logAuthEvent(logger, 'warn', {
        endpoint: 'callback',
        code: 'CALLBACK_METHOD_NOT_ALLOWED',
        status: 405,
      });
      res.setHeader('Allow', 'GET');
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    const config = getAuthConfig(env);
    if (!config.clientId || !config.clientSecret || config.stateSecret.length < 16) {
      logAuthEvent(logger, 'error', {
        endpoint: 'callback',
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
        endpoint: 'callback',
        code: 'ORIGIN_VALIDATION_FAILED',
        status: 403,
        hasHost: Boolean(req?.headers?.['x-forwarded-host'] || req?.headers?.host),
      });
      res.status(403).json({ error: 'Untrusted callback origin.' });
      return;
    }

    const isHttps = canonicalOrigin.startsWith('https://');
    // Always expire the CSRF state cookie immediately so states cannot be replayed.
    res.setHeader('Set-Cookie', buildStateCookieHeader('', { maxAgeSeconds: 0, isHttps }));

    const url = new URL(req.url || '/api/callback', canonicalOrigin);
    const oauthError = url.searchParams.get('error');
    if (oauthError) {
      logAuthEvent(logger, 'warn', {
        endpoint: 'callback',
        code: 'GITHUB_OAUTH_CANCELLED',
        status: 400,
        githubError: sanitizeIdentifier(oauthError),
      });
      sendCallbackHtml(res, 400, {
        status: 'error',
        content: { error: 'GitHub sign-in was canceled or denied.' },
        targetOrigin: canonicalOrigin,
        heading: 'Sign-In Canceled',
        message: 'GitHub sign-in was canceled or denied. You can close this window.',
        diagnosticCode: 'GITHUB_OAUTH_CANCELLED',
      });
      return;
    }

    const codeParam = url.searchParams.get('code') || '';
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
      logAuthEvent(logger, 'warn', {
        endpoint: 'callback',
        code: 'OAUTH_STATE_INVALID',
        status: 403,
        reason: stateCheck.reason,
        hasStateParam: Boolean(stateParam),
        hasStateCookie: Boolean(cookieState),
      });
      sendCallbackHtml(res, 403, {
        status: 'error',
        content: { error: 'Invalid or expired authentication state. Please try again.' },
        targetOrigin: canonicalOrigin,
        heading: 'Authentication Rejected',
        message: 'Session verification failed or expired. Close this window and sign in again.',
        diagnosticCode: 'OAUTH_STATE_INVALID',
      });
      return;
    }

    if (!codeParam || codeParam.length > 512) {
      logAuthEvent(logger, 'warn', {
        endpoint: 'callback',
        code: 'OAUTH_CODE_INVALID',
        status: 400,
        hasQueryCode: Boolean(codeParam),
      });
      sendCallbackHtml(res, 400, {
        status: 'error',
        content: { error: 'Missing authorization code.' },
        targetOrigin: canonicalOrigin,
        heading: 'Authentication Failed',
        message: 'Missing GitHub authorization code.',
        diagnosticCode: 'OAUTH_CODE_INVALID',
      });
      return;
    }

    let tokenData;
    let tokenHttpStatus = null;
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
          code: codeParam,
          redirect_uri: `${canonicalOrigin}/api/callback`,
        }),
      });

      tokenHttpStatus = tokenRes.status;
      if (!tokenRes.ok) {
        logAuthEvent(logger, 'error', {
          endpoint: 'callback',
          code: 'GITHUB_TOKEN_EXCHANGE_HTTP_ERROR',
          status: 502,
          githubStatus: tokenHttpStatus,
        });
        sendCallbackHtml(res, 502, {
          status: 'error',
          content: { error: 'Failed to communicate with GitHub authentication service.' },
          targetOrigin: canonicalOrigin,
          heading: 'Authentication Error',
          message: 'Could not complete GitHub token exchange.',
          diagnosticCode: 'GITHUB_TOKEN_EXCHANGE_HTTP_ERROR',
        });
        return;
      }
      tokenData = await tokenRes.json();
    } catch (err) {
      logAuthEvent(logger, 'error', {
        endpoint: 'callback',
        code: 'GITHUB_TOKEN_EXCHANGE_NETWORK_ERROR',
        status: 502,
        errorName: err?.name || 'FetchError',
      });
      sendCallbackHtml(res, 502, {
        status: 'error',
        content: { error: 'Failed to communicate with GitHub authentication service.' },
        targetOrigin: canonicalOrigin,
        heading: 'Authentication Error',
        message: 'Could not complete GitHub token exchange.',
        diagnosticCode: 'GITHUB_TOKEN_EXCHANGE_NETWORK_ERROR',
      });
      return;
    }

    const accessToken = typeof tokenData?.access_token === 'string' ? tokenData.access_token : '';
    // Intentionally discard `tokenData.refresh_token` when GitHub token expiration is enabled
    // so refresh tokens never leave server memory or reach browser storage/HTML.
    if (!accessToken) {
      const githubError = sanitizeIdentifier(tokenData?.error);
      logAuthEvent(logger, 'error', {
        endpoint: 'callback',
        code: 'GITHUB_TOKEN_EXCHANGE_REJECTED',
        status: 401,
        githubStatus: tokenHttpStatus,
        githubError: githubError || 'missing_access_token',
      });
      sendCallbackHtml(res, 401, {
        status: 'error',
        content: { error: 'GitHub did not grant an access token.' },
        targetOrigin: canonicalOrigin,
        heading: 'Authentication Failed',
        message: 'GitHub did not issue an access token. Please try again.',
        diagnosticCode: 'GITHUB_TOKEN_EXCHANGE_REJECTED',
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
        logAuthEvent(logger, 'error', {
          endpoint: 'callback',
          code: 'GITHUB_USER_FETCH_FAILED',
          status: 502,
          githubStatus: userRes.status,
        });
        sendCallbackHtml(res, 502, {
          status: 'error',
          content: { error: 'Failed to verify GitHub account identity.' },
          targetOrigin: canonicalOrigin,
          heading: 'Verification Failed',
          message: 'Could not verify your GitHub account permissions.',
          diagnosticCode: 'GITHUB_USER_FETCH_FAILED',
        });
        return;
      }
      userData = await userRes.json();
    } catch (err) {
      logAuthEvent(logger, 'error', {
        endpoint: 'callback',
        code: 'GITHUB_USER_NETWORK_ERROR',
        status: 502,
        errorName: err?.name || 'FetchError',
      });
      sendCallbackHtml(res, 502, {
        status: 'error',
        content: { error: 'Failed to verify GitHub account identity.' },
        targetOrigin: canonicalOrigin,
        heading: 'Verification Failed',
        message: 'Could not verify your GitHub account permissions.',
        diagnosticCode: 'GITHUB_USER_NETWORK_ERROR',
      });
      return;
    }

    if (!isAuthorizedGitHubUser(userData?.login, config.allowedUsers)) {
      logAuthEvent(logger, 'warn', {
        endpoint: 'callback',
        code: 'GITHUB_USER_UNAUTHORIZED',
        status: 403,
        hasLogin: Boolean(userData?.login),
      });
      sendCallbackHtml(res, 403, {
        status: 'error',
        content: { error: 'This GitHub account is not authorized to edit this portfolio.' },
        targetOrigin: canonicalOrigin,
        heading: 'Access Denied',
        message: 'Signed-in GitHub account is not on the authorized editor allowlist.',
        diagnosticCode: 'GITHUB_USER_UNAUTHORIZED',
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
          logAuthEvent(logger, 'error', {
            endpoint: 'callback',
            code: 'GITHUB_REPO_ACCESS_FAILED',
            status: 403,
            githubStatus: repoRes.status,
          });
          sendCallbackHtml(res, 403, {
            status: 'error',
            content: {
              error: `Unable to access target repository ${config.targetRepo}.`,
            },
            targetOrigin: canonicalOrigin,
            heading: 'Permission Verification Failed',
            message: 'Could not access the target portfolio repository.',
            diagnosticCode: 'GITHUB_REPO_ACCESS_FAILED',
          });
          return;
        }
        const repoData = await repoRes.json();
        if (!repoData?.permissions?.push) {
          logAuthEvent(logger, 'warn', {
            endpoint: 'callback',
            code: 'GITHUB_REPO_PUSH_DENIED',
            status: 403,
            hasPushPermission: false,
          });
          sendCallbackHtml(res, 403, {
            status: 'error',
            content: {
              error: `Missing push permissions for repository ${config.targetRepo}.`,
            },
            targetOrigin: canonicalOrigin,
            heading: 'Permission Verification Failed',
            message: 'Push permission is required on the target portfolio repository.',
            diagnosticCode: 'GITHUB_REPO_PUSH_DENIED',
          });
          return;
        }

        const instRes = await fetchImpl('https://api.github.com/user/installations?per_page=100', {
          method: 'GET',
          headers: githubHeaders,
        });
        if (!instRes.ok) {
          logAuthEvent(logger, 'error', {
            endpoint: 'callback',
            code: 'GITHUB_APP_INSTALLATIONS_FETCH_FAILED',
            status: 403,
            githubStatus: instRes.status,
          });
          sendCallbackHtml(res, 403, {
            status: 'error',
            content: {
              error: `Unable to verify GitHub App installations for ${config.targetRepo}.`,
            },
            targetOrigin: canonicalOrigin,
            heading: 'Permission Verification Failed',
            message: 'Could not verify repository-scoped GitHub App installation.',
            diagnosticCode: 'GITHUB_APP_INSTALLATIONS_FETCH_FAILED',
          });
          return;
        }
        const instData = await instRes.json();
        const installations = Array.isArray(instData?.installations) ? instData.installations : [];
        if (installations.length !== 1 || installations[0]?.repository_selection !== 'selected') {
          logAuthEvent(logger, 'warn', {
            endpoint: 'callback',
            code: 'GITHUB_APP_INSTALLATIONS_SCOPE_INVALID',
            status: 403,
            installationCount: installations.length,
            repositorySelection: installations[0]?.repository_selection || 'none',
          });
          sendCallbackHtml(res, 403, {
            status: 'error',
            content: {
              error: `GitHub App must be installed strictly with selected-repository access to ${config.targetRepo} only.`,
            },
            targetOrigin: canonicalOrigin,
            heading: 'Repository Scope Too Broad',
            message:
              'Restrict the GitHub App installation strictly to this Portfolio repository only, then sign in again.',
            diagnosticCode: 'GITHUB_APP_INSTALLATIONS_SCOPE_INVALID',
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
          logAuthEvent(logger, 'error', {
            endpoint: 'callback',
            code: 'GITHUB_APP_INSTALLATION_REPOS_FETCH_FAILED',
            status: 403,
            githubStatus: instReposRes.status,
          });
          sendCallbackHtml(res, 403, {
            status: 'error',
            content: {
              error: `Unable to list installation repositories for ${config.targetRepo}.`,
            },
            targetOrigin: canonicalOrigin,
            heading: 'Permission Verification Failed',
            message: 'Could not verify GitHub App installation repositories.',
            diagnosticCode: 'GITHUB_APP_INSTALLATION_REPOS_FETCH_FAILED',
          });
          return;
        }
        const instReposData = await instReposRes.json();
        const repos = Array.isArray(instReposData?.repositories) ? instReposData.repositories : [];
        if (
          repos.length !== 1 ||
          String(repos[0]?.full_name || '').toLowerCase() !== config.targetRepo
        ) {
          logAuthEvent(logger, 'warn', {
            endpoint: 'callback',
            code: 'GITHUB_APP_REPO_SCOPE_MISMATCH',
            status: 403,
            repoCount: repos.length,
            matchesTargetRepo: false,
          });
          sendCallbackHtml(res, 403, {
            status: 'error',
            content: {
              error: `GitHub App installation must grant access solely to ${config.targetRepo}.`,
            },
            targetOrigin: canonicalOrigin,
            heading: 'Repository Scope Mismatch',
            message:
              'Update GitHub App installation repositories so only this Portfolio repository is selected.',
            diagnosticCode: 'GITHUB_APP_REPO_SCOPE_MISMATCH',
          });
          return;
        }
      } catch (err) {
        logAuthEvent(logger, 'error', {
          endpoint: 'callback',
          code: 'GITHUB_APP_VERIFICATION_NETWORK_ERROR',
          status: 403,
          errorName: err?.name || 'Error',
        });
        sendCallbackHtml(res, 403, {
          status: 'error',
          content: {
            error: `Unable to verify repository-scoped GitHub App permissions for ${config.targetRepo}.`,
          },
          targetOrigin: canonicalOrigin,
          heading: 'Permission Verification Failed',
          message: 'Could not verify repository-scoped GitHub App permissions.',
          diagnosticCode: 'GITHUB_APP_VERIFICATION_NETWORK_ERROR',
        });
        return;
      }
    }

    logAuthEvent(logger, 'info', {
      endpoint: 'callback',
      code: 'AUTH_CALLBACK_SUCCEEDED',
      status: 200,
      authMode: config.authMode,
    });

    sendCallbackHtml(res, 200, {
      status: 'success',
      content: { token: accessToken, provider: 'github' },
      targetOrigin: canonicalOrigin,
      heading: 'Signed In',
      message: 'Returning to the CMS editor…',
    });
  } catch (err) {
    logAuthEvent(logger, 'error', {
      endpoint: 'callback',
      code: 'OAUTH_UNEXPECTED_ERROR',
      status: 500,
      errorName: err?.name || 'Error',
    });
    res.status(500).json({ error: 'Authentication callback failed unexpectedly.' });
  }
}

export default async function handler(req, res) {
  return handleCallbackRequest(req, res);
}
