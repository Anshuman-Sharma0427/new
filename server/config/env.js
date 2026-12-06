const path = require('path');
const dotenv = require('dotenv');

// Load root .env and fallback server/.env without overriding existing runtime env vars
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

function getJwtSecret() {
    const configured = process.env.JWT_SECRET?.trim();
    if (!configured) {
        throw new Error(
            'JWT_SECRET environment variable is not configured. Please set JWT_SECRET before signing or verifying tokens.'
        );
    }

    return configured;
}

function normalizeOriginValue(rawOrigin) {
    if (typeof rawOrigin !== 'string') return '';
    const trimmed = rawOrigin.trim();
    if (!trimmed) return '';
    try {
        return new URL(trimmed).origin;
    } catch {
        return trimmed.replace(/\/+$/, '');
    }
}

function getAllowedOrigins() {
    const raw = [
        process.env.APP_URL,
        process.env.CLIENT_URL,
        process.env.ALLOWED_ORIGINS,
        process.env.FRONTEND_URL
    ]
        .filter(Boolean)
        .join(',');

    const configuredOrigins = raw
        .split(',')
        .map((item) => normalizeOriginValue(item))
        .filter(Boolean);

    return new Set([
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'https://evenhub-delta.vercel.app',
        ...configuredOrigins
    ]);
}

function isOriginAllowed(origin) {
    if (!origin) return true; // Same-origin or server-to-server / CLI requests

    const normalizedOrigin = normalizeOriginValue(origin);
    const allowed = getAllowedOrigins();
    if (allowed.has(origin) || (normalizedOrigin && allowed.has(normalizedOrigin))) {
        return true;
    }

    try {
        const parsed = new URL(origin);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return false;
        }
        // Allow AI Studio preview/deployed *.run.app origins and localhost ports
        if (
            parsed.hostname === 'localhost' ||
            parsed.hostname === '127.0.0.1' ||
            parsed.hostname.endsWith('.run.app')
        ) {
            return true;
        }
    } catch {
        return false;
    }

    return false;
}

function isSameRequestOrigin(origin, req) {
    if (!origin || !req) return false;
    let parsedOrigin;
    try {
        parsedOrigin = new URL(origin);
    } catch {
        return false;
    }

    if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
        return false;
    }

    const rawHost =
        (typeof req.get === 'function'
            ? req.get('x-forwarded-host') || req.get('host')
            : req.headers?.['x-forwarded-host'] || req.headers?.host) || '';
    const requestHost = String(rawHost).split(',')[0].trim().toLowerCase();
    if (!requestHost) return false;

    return parsedOrigin.host.toLowerCase() === requestHost;
}

function corsOriginValidator(origin, callback) {
    if (isOriginAllowed(origin)) {
        return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS policy'));
}

function corsOptionsDelegate(req, callback) {
    const origin =
        typeof req?.get === 'function' ? req.get('origin') : req?.headers?.origin;

    const reqPath = req?.path || req?.url || '';
    const isPublicStaticGet =
        (req?.method === 'GET' || req?.method === 'HEAD') &&
        !reqPath.startsWith('/api') &&
        !reqPath.startsWith('/socket.io');

    if (
        !origin ||
        isPublicStaticGet ||
        isOriginAllowed(origin) ||
        isSameRequestOrigin(origin, req)
    ) {
        return callback(null, {
            origin: true,
            methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
            credentials: true
        });
    }

    return callback(new Error('Not allowed by CORS policy'));
}

function isValidHttpUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return false;
    const trimmed = value.trim();
    if (trimmed.startsWith('/')) return true;
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
    getJwtSecret,
    isOriginAllowed,
    isSameRequestOrigin,
    corsOriginValidator,
    corsOptionsDelegate,
    isValidHttpUrl,
    escapeRegex
};
