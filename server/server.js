const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { corsOptionsDelegate } = require('./config/env');
const { getDbStatus } = require('./config/db');
const { isEmailConfigured } = require('./services/emailService');
const { isGithubOAuthConfigured } = require('./controllers/authController');

const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const userRoutes = require('./routes/userRoutes');
const requireDatabase = require('./middleware/dbMiddleware');
const errorMiddleware = require('./middleware/errorMiddleware');

const app = express();

// Security & request parsing middleware
app.set('trust proxy', 1);
app.use(cors(corsOptionsDelegate));

app.use(express.json({ limit: '1mb' }));

// Root endpoint for backend-only API service
app.get('/', (req, res) => {
    return res.status(200).json({
        status: 'ok',
        service: 'EventHub API',
        message: 'EventHub backend API is running'
    });
});

// Health check endpoint (reports real database, email, payment mode, and auth config booleans without exposing secrets)
app.get('/api/health', (req, res) => {
    const dbStatus = getDbStatus();
    return res.status(200).json({
        status: 'ok',
        database: dbStatus.connected ? 'connected' : 'disconnected',
        databaseName: dbStatus.connected ? mongoose.connection.name || null : null,
        databaseConfigured: dbStatus.configured,
        databaseError: dbStatus.connected ? null : dbStatus.lastError,
        emailConfigured: isEmailConfigured(),
        githubOAuthConfigured: isGithubOAuthConfigured(),
        paymentGateway: 'simulated_demo',
        simulatedPaymentEnabled: true,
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

// Return JSON 404 for unknown non-API routes
app.use((req, res) => {
    return res.status(404).json({
        message: 'Route not found'
    });
});

// Centralized JSON error handler (placed after all routes)
app.use(errorMiddleware);

module.exports = app;