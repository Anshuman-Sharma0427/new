const express = require('express');
const router = express.Router();

const {
    createBooking,
    createPaymentOrder,
    confirmPayment,
    markPaymentFailed,
    getPaymentStatus,
    getMyBookings,
    cancelBooking,
    getEventAttendees,
    getBookingTicket,
    verifyTicket
} = require('../controllers/bookingController');

const protect = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

// Simulated demo payment checkout & confirmation routes
router.post('/create-payment-order', protect, createPaymentOrder);
router.post('/confirm-payment', protect, confirmPayment);
router.post('/fail-payment', protect, markPaymentFailed);
router.post('/mark-payment-failed', protect, markPaymentFailed);
router.get('/payment-status/:bookingId', protect, getPaymentStatus);

// Authenticated attendee booking routes (free events + history + cancellation)
router.post('/', protect, createBooking);
router.get('/my-bookings', protect, getMyBookings);
router.get('/my', protect, getMyBookings);
router.put('/cancel/:id', protect, cancelBooking);
router.patch('/:id/cancel', protect, cancelBooking);

// Organizer attendee management & ticket verification
router.get('/event/:eventId', protect, authorizeRoles('organizer'), getEventAttendees);
router.get('/verify/:ticketCode', protect, authorizeRoles('organizer'), verifyTicket);
router.post('/verify', protect, authorizeRoles('organizer'), verifyTicket);

// Protected QR ticket retrieval
router.get('/:id/ticket', protect, getBookingTicket);

module.exports = router;