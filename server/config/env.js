const crypto = require('crypto');
const path = require('path');
const dotenv = require('dotenv');

// Load root .env and fallback server/.env without overriding existing runtime env vars
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

let ephemeralJwtSecret = null;

function getJwtSecret() {
    const configured = process.env.JWT_SECRET?.trim();
    if (configured) {
        return configured;
    }

    if (!ephemeralJwtSecret) {
        ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');
        console.warn(
            '[EventHub] JWT_SECRET not configured — using ephemeral in-memory secret for this process.'
        );
    }

    return ephemeralJwtSecret;
}

function getAllowedOrigins() {
    const raw = [
        process.env.CLIENT_URL,
        process.env.ALLOWED_ORIGINS,
        process.env.FRONTEND_URL
    ]
        .filter(Boolean)
        .join(',');

    const configuredOrigins = raw
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

    return new Set([
        'http://localhost:3000',
        'http://127.0.0.1:3000',
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        ...configuredOrigins
    ]);
}

function isOriginAllowed(origin) {
    if (!origin) return true; // Same-origin or server-to-server / CLI requests

    const allowed = getAllowedOrigins();
    if (allowed.has(origin)) return true;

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

function corsOriginValidator(origin, callback) {
    if (isOriginAllowed(origin)) {
        return callback(null, true);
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
    corsOriginValidator,
    isValidHttpUrl,
    escapeRegex
};
