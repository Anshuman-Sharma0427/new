const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret, isOriginAllowed } = require('../config/env');
const { sendWelcomeEmail } = require('../services/emailService');

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const OAUTH_EXCHANGE_TTL_MS = 60 * 1000;
const pendingOAuthExchanges = new Map();

function isSafeString(value) {
    return typeof value === 'string';
}

function timingSafeCompare(a, b) {
    const bufA = Buffer.from(String(a));
    const bufB = Buffer.from(String(b));
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function isGithubOAuthConfigured() {
    return Boolean(
        process.env.GITHUB_CLIENT_ID?.trim() &&
            process.env.GITHUB_CLIENT_SECRET?.trim()
    );
}

function resolveGithubCallbackUri(req) {
    const explicitCallback = process.env.GITHUB_CALLBACK_URL?.trim();
    if (explicitCallback) {
        return explicitCallback;
    }

    const requestedOrigin =
        typeof req.query?.origin === 'string' ? req.query.origin.trim() : '';
    if (requestedOrigin && isOriginAllowed(requestedOrigin)) {
        try {
            const parsed = new URL(requestedOrigin);
            return `${parsed.origin}/api/auth/github/callback`;
        } catch {
            // Fall through to APP_URL / request host
        }
    }

    const configuredAppUrl = process.env.APP_URL?.trim();
    if (configuredAppUrl) {
        return `${configuredAppUrl.replace(/\/+$/, '')}/api/auth/github/callback`;
    }

    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
    const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
    return `${proto}://${host}/api/auth/github/callback`;
}

function signOAuthState(payload) {
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
        .createHmac('sha256', getJwtSecret())
        .update(encoded)
        .digest('base64url');
    return `${encoded}.${sig}`;
}

function verifyOAuthState(rawState) {
    if (!isSafeString(rawState) || !rawState.includes('.')) return null;
    const parts = rawState.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
        .createHmac('sha256', getJwtSecret())
        .update(encoded)
        .digest('base64url');
    if (!timingSafeCompare(sig, expectedSig)) return null;

    try {
        const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Number(parsed.exp) <= Date.now()) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

function pruneExpiredExchanges() {
    const now = Date.now();
    for (const [key, entry] of pendingOAuthExchanges.entries()) {
        if (entry.expiresAt <= now) {
            pendingOAuthExchanges.delete(key);
        }
    }
}

function renderOAuthPopupResult({ success, exchangeCode, errorMessage, targetOrigin }) {
    const safeOrigin =
        typeof targetOrigin === 'string' && isOriginAllowed(targetOrigin)
            ? targetOrigin
            : '';
    const messagePayload = success
        ? { type: 'GITHUB_OAUTH_SUCCESS', exchangeCode }
        : { type: 'GITHUB_OAUTH_ERROR', message: errorMessage || 'GitHub login failed.' };

    const serializedPayload = JSON.stringify(messagePayload).replace(/</g, '\\u003c');
    const serializedOrigin = JSON.stringify(safeOrigin || '*');
    const fallbackUrl = success
        ? `${safeOrigin}/login?githubExchange=${encodeURIComponent(exchangeCode)}`
        : `${safeOrigin}/login?oauthError=${encodeURIComponent(errorMessage || 'GitHub login failed.')}`;

    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>EventHub GitHub Authentication</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; display: grid; place-items: center; min-height: 100vh; margin: 0; background: #f5f5fa; color: #191b38; }
      .box { background: #fff; border: 1px solid #e1e2ed; border-radius: 12px; padding: 28px 32px; max-width: 400px; text-align: center; box-shadow: 0 12px 30px rgba(25, 27, 56, 0.08); }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 14px; color: #565874; margin: 0; }
    </style>
  </head>
  <body>
    <div class="box">
      <h1>${success ? 'GitHub Authentication Complete' : 'GitHub Authentication Failed'}</h1>
      <p>${escapeHtml(success ? 'Completing sign-in and closing this window...' : errorMessage || 'Unable to complete GitHub sign-in.')}</p>
    </div>
    <script>
      (function () {
        var payload = ${serializedPayload};
        var targetOrigin = ${serializedOrigin};
        if (window.opener && !window.opener.closed) {
          try {
            window.opener.postMessage(payload, targetOrigin);
          } catch (e) {
            window.opener.postMessage(payload, '*');
          }
          window.close();
          return;
        }
        window.location.replace(${JSON.stringify(fallbackUrl)});
      })();
    </script>
  </body>
</html>`;
}

// User Signup
const signup = async (req, res, next) => {
    try {
        const { name, email, password, role, organizerCode } = req.body || {};

        if (!isSafeString(name) || name.trim().length < 2 || name.trim().length > 100) {
            return res.status(400).json({
                message: 'Please enter a valid full name (2–100 characters).'
            });
        }

        if (!isSafeString(email)) {
            return res.status(400).json({
                message: 'Please enter a valid email address.'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                message: 'Please enter a valid email address.'
            });
        }

        if (!isSafeString(password) || password.length < 6 || password.length > 128) {
            return res.status(400).json({
                message: 'Password must be between 6 and 128 characters long.'
            });
        }

        // Prevent privilege escalation: users cannot self-assign organizer or arbitrary roles
        let assignedRole = 'user';
        if (role !== undefined && role !== null && role !== '' && role !== 'user') {
            if (!isSafeString(role) || role !== 'organizer') {
                return res.status(403).json({
                    message: 'Invalid role requested. Public registration is restricted to attendee accounts.'
                });
            }

            const configuredInvite = process.env.ORGANIZER_INVITE_CODE?.trim();
            if (
                !configuredInvite ||
                !isSafeString(organizerCode) ||
                !timingSafeCompare(organizerCode.trim(), configuredInvite)
            ) {
                return res.status(403).json({
                    message:
                        'Organizer registration requires a valid organizer invite code. Please register as an attendee or contact an administrator.'
                });
            }

            assignedRole = 'organizer';
        }

        const existingUser = await User.findOne({ email: { $eq: normalizedEmail } });
        if (existingUser) {
            return res.status(400).json({
                message: 'Email already registered'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            authProvider: 'local',
            role: assignedRole
        });

        void sendWelcomeEmail({ to: user.email, name: user.name });

        return res.status(201).json({
            message: 'Registration successful',
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        return next(error);
    }
};

// User Login
const login = async (req, res, next) => {
    try {
        const { email, password } = req.body || {};

        if (!isSafeString(email) || !isSafeString(password) || !password) {
            return res.status(400).json({
                message: 'Email and password are required.'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                message: 'Please enter a valid email address.'
            });
        }

        const user = await User.findOne({ email: { $eq: normalizedEmail } });
        if (!user) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const storedHash = typeof user.password === 'string' ? user.password.trim() : '';
        if (!storedHash) {
            return res.status(401).json({
                message:
                    user.authProvider === 'github'
                        ? 'This account uses GitHub login. Please continue with GitHub.'
                        : 'Invalid email or password'
            });
        }

        const isMatch = await bcrypt.compare(password, storedHash);
        if (!isMatch) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const token = jwt.sign(
            { id: user._id, role: user.role },
            getJwtSecret(),
            { expiresIn: '7d' }
        );

        return res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        return next(error);
    }
};

// Report GitHub OAuth configuration status without exposing secrets
const getGithubAuthStatus = (req, res) => {
    const callbackUrl = resolveGithubCallbackUri(req);
    return res.status(200).json({
        configured: isGithubOAuthConfigured(),
        callbackUrl
    });
};

// Build GitHub OAuth provider authorization URL for direct popup navigation
const getGithubAuthUrl = (req, res) => {
    if (!isGithubOAuthConfigured()) {
        return res.status(503).json({
            message:
                'GitHub OAuth is not configured on this server yet. Please set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET.'
        });
    }

    const redirectUri = resolveGithubCallbackUri(req);
    let targetOrigin = '';
    try {
        targetOrigin = new URL(redirectUri).origin;
    } catch {
        targetOrigin = '';
    }

    const state = signOAuthState({
        nonce: crypto.randomBytes(16).toString('hex'),
        redirectUri,
        targetOrigin,
        exp: Date.now() + OAUTH_STATE_TTL_MS
    });

    const params = new URLSearchParams({
        client_id: process.env.GITHUB_CLIENT_ID.trim(),
        redirect_uri: redirectUri,
        scope: 'read:user user:email',
        state
    });

    return res.status(200).json({
        url: `https://github.com/login/oauth/authorize?${params.toString()}`,
        callbackUrl: redirectUri
    });
};

// Handle GitHub OAuth callback, create/link MongoDB user, and pass short-lived exchange code via postMessage
const githubCallback = async (req, res) => {
    const { code, state, error: oauthError, error_description: oauthErrorDesc } = req.query || {};
    const verifiedState = verifyOAuthState(state);
    const targetOrigin = verifiedState?.targetOrigin || '';

    if (oauthError) {
        return res.status(400).send(
            renderOAuthPopupResult({
                success: false,
                errorMessage:
                    typeof oauthErrorDesc === 'string' && oauthErrorDesc.trim()
                        ? oauthErrorDesc.trim()
                        : 'GitHub authorization was denied or cancelled.',
                targetOrigin
            })
        );
    }

    if (!isGithubOAuthConfigured()) {
        return res.status(503).send(
            renderOAuthPopupResult({
                success: false,
                errorMessage: 'GitHub OAuth credentials are not configured on the server.',
                targetOrigin
            })
        );
    }

    if (!verifiedState || !isSafeString(code) || !code.trim()) {
        return res.status(400).send(
            renderOAuthPopupResult({
                success: false,
                errorMessage: 'Invalid or expired GitHub OAuth state. Please try again.',
                targetOrigin
            })
        );
    }

    try {
        const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                client_id: process.env.GITHUB_CLIENT_ID.trim(),
                client_secret: process.env.GITHUB_CLIENT_SECRET.trim(),
                code: code.trim(),
                redirect_uri: verifiedState.redirectUri
            })
        });

        const tokenData = await tokenResponse.json();
        const githubAccessToken = tokenData?.access_token;
        if (!tokenResponse.ok || !githubAccessToken) {
            return res.status(401).send(
                renderOAuthPopupResult({
                    success: false,
                    errorMessage:
                        tokenData?.error_description ||
                        'Failed to exchange GitHub authorization code.',
                    targetOrigin
                })
            );
        }

        const ghHeaders = {
            Authorization: `Bearer ${githubAccessToken}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'EventHub-App'
        };

        const [profileRes, emailsRes] = await Promise.all([
            fetch('https://api.github.com/user', { headers: ghHeaders }),
            fetch('https://api.github.com/user/emails', { headers: ghHeaders })
        ]);

        if (!profileRes.ok) {
            return res.status(502).send(
                renderOAuthPopupResult({
                    success: false,
                    errorMessage: 'Unable to fetch GitHub user profile.',
                    targetOrigin
                })
            );
        }

        const ghProfile = await profileRes.json();
        const githubId = ghProfile?.id ? String(ghProfile.id) : '';
        const githubUsername =
            typeof ghProfile?.login === 'string' ? ghProfile.login.trim() : '';
        if (!githubId) {
            return res.status(400).send(
                renderOAuthPopupResult({
                    success: false,
                    errorMessage: 'GitHub profile did not include a valid account ID.',
                    targetOrigin
                })
            );
        }

        let verifiedEmail = '';
        if (emailsRes.ok) {
            const emailsList = await emailsRes.json();
            if (Array.isArray(emailsList)) {
                const primaryVerified = emailsList.find(
                    (item) => item?.verified && item?.primary && typeof item?.email === 'string'
                );
                const anyVerified = emailsList.find(
                    (item) => item?.verified && typeof item?.email === 'string'
                );
                verifiedEmail = (primaryVerified?.email || anyVerified?.email || '')
                    .trim()
                    .toLowerCase();
            }
        }

        if (!verifiedEmail && typeof ghProfile?.email === 'string' && ghProfile.email.trim()) {
            verifiedEmail = ghProfile.email.trim().toLowerCase();
        }

        if (!verifiedEmail) {
            return res.status(400).send(
                renderOAuthPopupResult({
                    success: false,
                    errorMessage:
                        'A verified email address on your GitHub account is required to sign in.',
                    targetOrigin
                })
            );
        }

        let user = await User.findOne({ githubId: { $eq: githubId } });
        if (!user) {
            user = await User.findOne({ email: { $eq: verifiedEmail } });
            if (user) {
                user.githubId = githubId;
                if (githubUsername) user.githubUsername = githubUsername;
                await user.save();
            } else {
                const rawName =
                    typeof ghProfile?.name === 'string' && ghProfile.name.trim().length >= 2
                        ? ghProfile.name.trim()
                        : githubUsername || 'GitHub User';
                const displayName = rawName.slice(0, 100);

                user = await User.create({
                    name: displayName.length >= 2 ? displayName : `${displayName} User`,
                    email: verifiedEmail,
                    authProvider: 'github',
                    githubId,
                    githubUsername,
                    role: 'user'
                });

                void sendWelcomeEmail({ to: user.email, name: user.name });
            }
        }

        const token = jwt.sign(
            { id: user._id, role: user.role },
            getJwtSecret(),
            { expiresIn: '7d' }
        );

        pruneExpiredExchanges();
        const exchangeCode = crypto.randomBytes(24).toString('hex');
        pendingOAuthExchanges.set(exchangeCode, {
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            },
            expiresAt: Date.now() + OAUTH_EXCHANGE_TTL_MS
        });

        return res.status(200).send(
            renderOAuthPopupResult({
                success: true,
                exchangeCode,
                targetOrigin
            })
        );
    } catch (error) {
        console.error('[EventHub] GitHub OAuth callback error:', error.message);
        return res.status(500).send(
            renderOAuthPopupResult({
                success: false,
                errorMessage: 'Unexpected error while completing GitHub sign-in.',
                targetOrigin
            })
        );
    }
};

// Exchange single-use OAuth code for EventHub JWT + user profile
const exchangeGithubCode = (req, res) => {
    const { exchangeCode } = req.body || {};
    if (!isSafeString(exchangeCode) || !exchangeCode.trim()) {
        return res.status(400).json({
            message: 'Missing GitHub OAuth exchange code.'
        });
    }

    pruneExpiredExchanges();
    const record = pendingOAuthExchanges.get(exchangeCode.trim());
    pendingOAuthExchanges.delete(exchangeCode.trim());

    if (!record || record.expiresAt <= Date.now()) {
        return res.status(401).json({
            message: 'GitHub sign-in session expired. Please try again.'
        });
    }

    return res.status(200).json({
        message: 'GitHub login successful',
        token: record.token,
        user: record.user
    });
};

module.exports = {
    signup,
    login,
    getGithubAuthStatus,
    getGithubAuthUrl,
    githubCallback,
    exchangeGithubCode,
    isGithubOAuthConfigured
};