const http = require('http');
const app = require('./server');
const connectDB = require('./config/db');
const initializeSocket = require('./sockets/socket');

const PORT = process.env.PORT || 5000;

// Create HTTP server
const server = http.createServer(app);

// Initialize Socket.IO
const io = initializeSocket(server);

app.set('io', io);

// Connect database and start server
connectDB().then(() => {
    server.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
});