const http = require('http');
require('./config/env');
const app = require('./server');
const connectDB = require('./config/db');
const initializeSocket = require('./sockets/socket');
const { registerEventListeners } = require('./events/eventBus');

const { releaseExpiredPendingBookings } = require('./controllers/bookingController');
const mongoose = require('mongoose');

const PORT = Number(process.env.PORT) || 3000;

// Create HTTP server
const server = http.createServer(app);

// Initialize authenticated Socket.IO server and EventEmitter listeners
const io = initializeSocket(server);
app.set('io', io);
registerEventListeners(app);

// Connect to MongoDB Atlas and listen on 0.0.0.0:PORT
connectDB();

// Periodically release expired pending payment reservations (every 60 seconds)
const cleanupTimer = setInterval(() => {
    if (mongoose.connection.readyState === 1) {
        void releaseExpiredPendingBookings().catch(() => {});
    }
}, 60 * 1000);
if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
}

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
});