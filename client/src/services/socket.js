import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

let socketInstance = null;

export function getSocket(token) {
    if (!socketInstance) {
        socketInstance = io(SOCKET_URL, {
            autoConnect: false,
            transports: ['websocket', 'polling'],
            auth: token ? { token } : undefined
        });
    } else if (token) {
        socketInstance.auth = { token };
    }
    return socketInstance;
}

export function disconnectSocket() {
    if (socketInstance) {
        socketInstance.disconnect();
        socketInstance = null;
    }
}
