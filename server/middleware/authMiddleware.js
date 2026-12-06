const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../config/env');

const protect = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                message: 'Access denied. Please login.'
            });
        }

        const token = authHeader.split(' ')[1]?.trim();
        if (!token) {
            return res.status(401).json({
                message: 'Access denied. Please login.'
            });
        }

        const decoded = jwt.verify(token, getJwtSecret());
        if (!decoded?.id) {
            return res.status(401).json({
                message: 'Invalid token payload'
            });
        }

        req.user = decoded.id;
        req.userRole = decoded.role;

        next();
    } catch {
        return res.status(401).json({
            message: 'Invalid or expired token'
        });
    }
};

module.exports = protect;