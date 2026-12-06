import { useEffect, useRef, useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { getSocket, disconnectSocket } from '../services/socket';

function NotificationBell({ token }) {
    const [open, setOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [connected, setConnected] = useState(false);
    const panelRef = useRef(null);

    useEffect(() => {
        if (!token) {
            disconnectSocket();
            return undefined;
        }

        const socket = getSocket(token);
        if (!socket.connected) {
            socket.connect();
        }

        const handleConnect = () => setConnected(true);
        const handleDisconnect = () => setConnected(false);

        const pushNotification = (type, payload) => {
            const title =
                payload?.title ||
                (type === 'bookingConfirmed'
                    ? 'Booking Confirmed'
                    : type === 'newBooking'
                      ? 'New Ticket Booking'
                      : type === 'eventUpdated'
                        ? 'Event Updated'
                        : 'Notification');
            const message =
                payload?.message ||
                (typeof payload === 'string' ? payload : 'Update received from server.');

            setNotifications((prev) => [
                {
                    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    title,
                    message,
                    timestamp: new Date().toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                    }),
                    read: false
                },
                ...prev.slice(0, 19)
            ]);
        };

        const onNotification = (data) => pushNotification('notification', data);
        const onBookingConfirmed = (data) => pushNotification('bookingConfirmed', data);
        const onNewBooking = (data) => pushNotification('newBooking', data);
        const onEventUpdated = (data) => pushNotification('eventUpdated', data);

        socket.on('connect', handleConnect);
        socket.on('disconnect', handleDisconnect);
        socket.on('notification', onNotification);
        socket.on('bookingConfirmed', onBookingConfirmed);
        socket.on('newBooking', onNewBooking);
        socket.on('eventUpdated', onEventUpdated);

        return () => {
            socket.off('connect', handleConnect);
            socket.off('disconnect', handleDisconnect);
            socket.off('notification', onNotification);
            socket.off('bookingConfirmed', onBookingConfirmed);
            socket.off('newBooking', onNewBooking);
            socket.off('eventUpdated', onEventUpdated);
        };
    }, [token]);

    useEffect(() => {
        if (!open) return undefined;
        const handleOutsideClick = (e) => {
            if (panelRef.current && !panelRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [open]);

    const unreadCount = notifications.filter((n) => !n.read).length;

    const markAllRead = () => {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    };

    return (
        <div className="eh-notif-wrap" ref={panelRef}>
            <button
                type="button"
                className="eh-notif-btn"
                aria-label="Notifications"
                aria-expanded={open}
                onClick={() => setOpen((prev) => !prev)}
            >
                <Bell size={18} />
                {unreadCount > 0 && (
                    <span className="eh-notif-count eh-tabular">{unreadCount}</span>
                )}
            </button>

            {open && (
                <div className="eh-notif-panel" role="region" aria-label="Notification center">
                    <div className="eh-notif-header">
                        <div>
                            <strong>Notifications</strong>
                            <span className="eh-notif-conn">
                                {connected ? 'Socket.IO connected' : 'Listening when connected'}
                            </span>
                        </div>
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                className="eh-notif-mark"
                                onClick={markAllRead}
                            >
                                <Check size={13} aria-hidden="true" />
                                <span>Mark read</span>
                            </button>
                        )}
                    </div>

                    {notifications.length > 0 ? (
                        <ul className="eh-notif-list">
                            {notifications.map((item) => (
                                <li
                                    key={item.id}
                                    className={`eh-notif-item ${item.read ? 'read' : ''}`}
                                >
                                    <div className="eh-notif-item-top">
                                        <strong>{item.title}</strong>
                                        <small>{item.timestamp}</small>
                                    </div>
                                    <p>{item.message}</p>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="eh-notif-empty">
                            <p>No live notifications yet.</p>
                            <small>
                                Real-time booking and event updates from Socket.IO will appear here.
                            </small>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default NotificationBell;
