const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { getJwtSecret, corsOriginValidator } = require('../config/env');

const initializeSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: corsOriginValidator,
            methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
            credentials: true
        }
    });

    io.use((socket, next) => {
        try {
            const authToken = socket.handshake.auth?.token;
            const headerToken = socket.handshake.headers?.authorization?.startsWith('Bearer ')
                ? socket.handshake.headers.authorization.split(' ')[1]
                : null;
            const token = (authToken || headerToken || '').trim();

            if (!token) {
                return next(new Error('Authentication required'));
            }

            const decoded = jwt.verify(token, getJwtSecret());
            if (!decoded?.id) {
                return next(new Error('Invalid token'));
            }

            socket.userId = String(decoded.id);
            socket.userRole = decoded.role || 'user';
            return next();
        } catch {
            return next(new Error('Authentication failed'));
        }
    });

    io.on('connection', (socket) => {
        socket.join(`user:${socket.userId}`);
        if (socket.userRole === 'organizer') {
            socket.join(`organizer:${socket.userId}`);
        }

        socket.on('disconnect', () => {
            // Rooms are automatically cleaned up on disconnect
        });
    });

    return io;
};

const emitToUser = (app, userId, eventName, payload) => {
    const io = app?.get?.('io');
    if (!io || !userId) return;
    io.to(`user:${String(userId)}`).emit(eventName, payload);
};

module.exports = initializeSocket;
module.exports.emitToUser = emitToUser;