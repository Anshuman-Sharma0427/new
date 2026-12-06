const express = require('express');
const router = express.Router();

const {
    createBooking,
    createPaymentOrder,
    verifyPayment,
    markPaymentFailed,
    getPaymentStatus,
    handleRazorpayWebhook,
    getMyBookings,
    cancelBooking,
    getEventAttendees,
    getBookingTicket,
    verifyTicket
} = require('../controllers/bookingController');

const protect = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

// Razorpay server-to-server webhook (authenticated via X-Razorpay-Signature)
router.post('/webhook/razorpay', handleRazorpayWebhook);

// Razorpay paid booking checkout & verification routes
router.post('/create-payment-order', protect, createPaymentOrder);
router.post('/verify-payment', protect, verifyPayment);
router.post('/mark-payment-failed', protect, markPaymentFailed);
router.get('/payment-status/:bookingId', protect, getPaymentStatus);

// Authenticated attendee booking routes (preserving existing paths + REST aliases)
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