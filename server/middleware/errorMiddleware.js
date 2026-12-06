const { sanitizeDbErrorMessage } = require('../config/db');

const errorMiddleware = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
        return res.status(400).json({
            message: 'Invalid JSON payload'
        });
    }

    if (err.message === 'Not allowed by CORS policy') {
        return res.status(403).json({
            message: 'Origin not allowed by CORS policy'
        });
    }

    if (
        err.name === 'MongooseError' ||
        err.name === 'MongoNetworkError' ||
        err.name === 'MongoServerSelectionError' ||
        err.message?.includes('buffering timed out') ||
        err.message?.includes('Client must be connected')
    ) {
        return res.status(503).json({
            message: 'Database unavailable. Please verify MongoDB Atlas connectivity.'
        });
    }

    if (err.name === 'CastError') {
        return res.status(400).json({
            message: 'Invalid resource identifier format'
        });
    }

    if (err.name === 'ValidationError') {
        const messages = Object.values(err.errors || {}).map((e) => e.message);
        return res.status(400).json({
            message: messages.join(', ') || 'Validation error'
        });
    }

    if (err.code === 11000) {
        const field = Object.keys(err.keyPattern || {})[0] || 'field';
        return res.status(409).json({
            message: `A record with this ${field} already exists`
        });
    }

    const safeMessage = sanitizeDbErrorMessage(err.message);
    if (process.env.NODE_ENV !== 'production') {
        console.error('[EventHub API Error]:', safeMessage);
    }

    const statusCode = err.statusCode && err.statusCode >= 400 ? err.statusCode : 500;
    return res.status(statusCode).json({
        message: statusCode === 500 ? 'Internal Server Error' : safeMessage
    });
};

module.exports = errorMiddleware;