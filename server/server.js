const path = require('path');
const express = require('express');
const cors = require('cors');
const { corsOriginValidator } = require('./config/env');
const { getDbStatus } = require('./config/db');
const { isEmailConfigured } = require('./services/emailService');
const {
    isRazorpayConfigured,
    isWebhookConfigured
} = require('./services/razorpayService');

const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const userRoutes = require('./routes/userRoutes');
const requireDatabase = require('./middleware/dbMiddleware');
const errorMiddleware = require('./middleware/errorMiddleware');

const app = express();

// Security & request parsing middleware
app.set('trust proxy', 1);
app.use(
    cors({
        origin: corsOriginValidator,
        credentials: true
    })
);

// Preserve raw JSON payload strictly for Razorpay webhook signature verification
app.use(
    '/api/bookings/webhook/razorpay',
    express.raw({ type: 'application/json', limit: '1mb' })
);

const jsonParser = express.json({ limit: '1mb' });
app.use((req, res, next) => {
    if (req.originalUrl.startsWith('/api/bookings/webhook/razorpay')) {
        return next();
    }
    return jsonParser(req, res, next);
});

// Health check endpoint (reports real database, email, payment, and auth config booleans without exposing secrets)
app.get('/api/health', (req, res) => {
    const dbStatus = getDbStatus();
    return res.status(200).json({
        status: 'ok',
        database: dbStatus.connected ? 'connected' : 'disconnected',
        databaseConfigured: dbStatus.configured,
        databaseError: dbStatus.connected ? null : dbStatus.lastError,
        emailConfigured: isEmailConfigured(),
        razorpayConfigured: isRazorpayConfigured(),
        razorpayWebhookConfigured: isWebhookConfigured(),
        organizerInviteConfigured: Boolean(process.env.ORGANIZER_INVITE_CODE?.trim()),
        jwtSecretConfigured: Boolean(process.env.JWT_SECRET?.trim())
    });
});

// Database-backed API Routes (no silent mock fallbacks when DB is offline)
app.use('/api/auth', requireDatabase, authRoutes);
app.use('/api/events', requireDatabase, eventRoutes);
app.use('/api/bookings', requireDatabase, bookingRoutes);
app.use('/api/users', requireDatabase, userRoutes);

// Return JSON 404 for unknown API paths
app.use('/api', (req, res) => {
    return res.status(404).json({
        message: 'API endpoint not found'
    });
});

// Centralized JSON error handler
app.use(errorMiddleware);

// Serve built React frontend
const clientDistPath = path.join(__dirname, '../client/dist');
app.use(express.static(clientDistPath));

app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/socket.io')) {
        return res.sendFile(path.join(clientDistPath, 'index.html'));
    }
    next();
});

module.exports = app;