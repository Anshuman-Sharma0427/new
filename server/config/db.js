const mongoose = require('mongoose');

const dbState = {
    connected: false,
    lastError: null
};

function sanitizeDbErrorMessage(message) {
    if (!message || typeof message !== 'string') {
        return 'Database connection failed';
    }
    // Redact any embedded credentials in connection strings if present in error text
    return message.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://***:***@');
}

function normalizeMongoUri(rawUri) {
    if (typeof rawUri !== 'string') return '';
    let cleaned = rawUri.trim();

    // Strip accidental "MONGO_URI=" prefix if pasted from an .env line
    if (/^MONGO_URI\s*=/i.test(cleaned)) {
        cleaned = cleaned.replace(/^MONGO_URI\s*=\s*/i, '').trim();
    }

    // Strip matching surrounding single or double quotes
    if (
        (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
        (cleaned.startsWith("'") && cleaned.endsWith("'"))
    ) {
        cleaned = cleaned.slice(1, -1).trim();
    }

    return cleaned;
}

const connectDB = async () => {
    mongoose.set('bufferCommands', false);

    const mongoUri = normalizeMongoUri(process.env.MONGO_URI);
    if (!mongoUri) {
        dbState.connected = false;
        dbState.lastError = 'MONGO_URI environment variable is not configured';
        console.warn(
            '[EventHub] MongoDB connection skipped: MONGO_URI environment variable is not configured.'
        );
        return false;
    }

    if (!/^mongodb(\+srv)?:\/\//i.test(mongoUri)) {
        dbState.connected = false;
        dbState.lastError =
            'MONGO_URI must begin with mongodb:// or mongodb+srv://';
        console.error('[EventHub] MongoDB configuration error:', dbState.lastError);
        return false;
    }

    let isConnecting = true;

    mongoose.connection.removeAllListeners('connected');
    mongoose.connection.removeAllListeners('disconnected');
    mongoose.connection.removeAllListeners('error');

    mongoose.connection.on('connected', () => {
        dbState.connected = true;
        dbState.lastError = null;
    });

    mongoose.connection.on('disconnected', () => {
        dbState.connected = false;
        if (!isConnecting) {
            console.warn('[EventHub] MongoDB connection lost.');
        }
    });

    mongoose.connection.on('error', (err) => {
        dbState.connected = false;
        dbState.lastError = sanitizeDbErrorMessage(err.message);
        if (!isConnecting) {
            console.error('[EventHub] MongoDB connection error:', dbState.lastError);
        }
    });

    try {
        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 8000
        });
        isConnecting = false;
        dbState.connected = true;
        dbState.lastError = null;
        try {
            const Booking = require('../models/Booking');
            await Booking.syncIndexes();
        } catch (syncErr) {
            console.warn('[EventHub] Booking index sync skipped:', syncErr.message);
        }
        console.log('MongoDB Atlas connected successfully');
        return true;
    } catch (error) {
        isConnecting = false;
        dbState.connected = false;
        dbState.lastError = sanitizeDbErrorMessage(error.message);
        console.error('[EventHub] MongoDB connection failed:', dbState.lastError);
        return false;
    }
};

const getDbStatus = () => ({
    connected: mongoose.connection.readyState === 1,
    readyState: mongoose.connection.readyState,
    configured: Boolean(normalizeMongoUri(process.env.MONGO_URI)),
    lastError: dbState.lastError
});

module.exports = connectDB;
module.exports.getDbStatus = getDbStatus;
module.exports.sanitizeDbErrorMessage = sanitizeDbErrorMessage;
module.exports.normalizeMongoUri = normalizeMongoUri;