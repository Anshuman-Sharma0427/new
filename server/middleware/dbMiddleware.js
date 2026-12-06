const { getDbStatus } = require('../config/db');

const requireDatabase = (req, res, next) => {
    const status = getDbStatus();
    if (!status.connected) {
        return res.status(503).json({
            message: status.configured
                ? 'Database connection is currently unavailable. Please try again shortly.'
                : 'Database is not configured. Please set MONGO_URI in environment variables.',
            databaseConnected: false
        });
    }
    return next();
};

module.exports = requireDatabase;
