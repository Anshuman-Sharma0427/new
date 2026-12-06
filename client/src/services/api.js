import axios from 'axios';

const API = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api'
});

API.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (
        token &&
        token !== 'undefined' &&
        token !== 'null' &&
        !config.headers.Authorization
    ) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export function normalizeUser(rawUser) {
    if (!rawUser || typeof rawUser !== 'object' || Array.isArray(rawUser)) {
        return null;
    }
    const id = rawUser.id || rawUser._id;
    if (!id && !rawUser.email) {
        return null;
    }
    return {
        ...rawUser,
        id
    };
}

export async function resolveAuthSession(responseData, fallbackUser = null) {
    if (typeof responseData === 'string') {
        throw new Error(
            'Authentication endpoint returned HTML instead of JSON. Please verify the backend API server is running.'
        );
    }

    const payload =
        responseData?.data && typeof responseData.data === 'object'
            ? responseData.data
            : responseData;

    const token =
        typeof payload?.token === 'string' && payload.token.trim()
            ? payload.token.trim()
            : typeof payload?.accessToken === 'string' && payload.accessToken.trim()
              ? payload.accessToken.trim()
              : null;

    if (!token) {
        return { user: null, token: null };
    }

    let user = normalizeUser(payload?.user) || normalizeUser(fallbackUser);

    if (!user) {
        const profileResponse = await API.get('/users/profile', {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });
        user = normalizeUser(profileResponse.data);
    }

    return { user, token };
}

// Existing & Integrated Backend Endpoints
export const fetchEvents = (params) =>
    API.get('/events', params ? { params } : undefined);
export const fetchEventById = (id) => API.get(`/events/${id}`);
export const createEvent = (payload) => API.post('/events', payload);
export const updateEvent = (id, payload) => API.put(`/events/${id}`, payload);
export const deleteEvent = (id) => API.delete(`/events/${id}`);
export const fetchOrganizerStats = () => API.get('/events/organizer/stats');

export const createBooking = (payload) => API.post('/bookings', payload);
export const createPaymentOrder = (payload) =>
    API.post('/bookings/create-payment-order', payload);
export const confirmDemoPayment = (payload) =>
    API.post('/bookings/confirm-payment', payload);
export const markPaymentFailed = (payload) =>
    API.post('/bookings/mark-payment-failed', payload);
export const fetchPaymentStatus = (bookingId) =>
    API.get(`/bookings/payment-status/${bookingId}`);
export const fetchMyBookings = () => API.get('/bookings/my-bookings');
export const cancelBooking = (id) => API.put(`/bookings/cancel/${id}`);

export const fetchUserProfile = () => API.get('/users/profile');

export const fetchEventAttendees = (eventId) =>
    API.get(`/bookings/event/${eventId}`);

export const fetchBookingTicketQr = (bookingId) =>
    API.get(`/bookings/${bookingId}/ticket`);

export const verifyBookingTicket = (ticketCode) =>
    API.get(`/bookings/verify/${encodeURIComponent(ticketCode)}`);

export const fetchGithubAuthUrl = (origin) =>
    API.get('/auth/github/url', {
        params: origin ? { origin } : undefined
    });

export const exchangeGithubOAuthCode = (exchangeCode) =>
    API.post('/auth/github/exchange', { exchangeCode });

export default API;