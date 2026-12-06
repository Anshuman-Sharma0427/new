const crypto = require('crypto');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Event = require('../models/Event');
const User = require('../models/User');
const generateTicket = require('../utils/generateTicket');
const { emitToUser } = require('../sockets/socket');
const {
    sendBookingConfirmationEmail,
    sendBookingCancellationEmail
} = require('../services/emailService');
const {
    isRazorpayConfigured,
    isWebhookConfigured,
    getRazorpayKeyId,
    createOrder,
    fetchPayment,
    fetchOrderPayments,
    createRefund,
    verifyPaymentSignature,
    verifyWebhookSignature
} = require('../services/razorpayService');

const PENDING_RESERVATION_MS = 15 * 60 * 1000;
const TICKET_CODE_REGEX = /^[A-Za-z0-9_-]{4,128}$/;

async function ensureBookingQrCode(booking) {
    if (!booking || booking.status !== 'confirmed') return booking;

    let updated = false;
    if (!booking.ticketCode) {
        booking.ticketCode = crypto.randomUUID();
        updated = true;
    }

    if (!booking.qrCode) {
        booking.qrCode = await generateTicket({
            ticketCode: booking.ticketCode,
            bookingId: booking._id,
            eventId: booking.event?._id || booking.event
        });
        updated = true;
    }

    if (updated) {
        await Booking.updateOne(
            { _id: booking._id },
            { $set: { ticketCode: booking.ticketCode, qrCode: booking.qrCode } }
        );
    }

    return booking;
}

async function releaseExpiredPendingBookings(eventId = null) {
    const query = {
        status: 'pending',
        paymentStatus: 'pending',
        paymentExpiresAt: { $lte: new Date() },
        inventoryRestored: { $ne: true }
    };

    if (eventId && mongoose.Types.ObjectId.isValid(eventId)) {
        query.event = eventId;
    }

    const expiredCandidates = await Booking.find(query).select('_id');
    let releasedCount = 0;

    for (const candidate of expiredCandidates) {
        const updated = await Booking.findOneAndUpdate(
            {
                _id: candidate._id,
                status: 'pending',
                paymentStatus: 'pending',
                inventoryRestored: { $ne: true }
            },
            {
                $set: {
                    status: 'failed',
                    paymentStatus: 'failed',
                    paymentFailureReason: 'Payment session expired before completion',
                    inventoryRestored: true
                }
            },
            { new: true }
        );

        if (updated && updated.event) {
            await Event.findByIdAndUpdate(updated.event, {
                $inc: { availableTickets: updated.tickets }
            });
            releasedCount += 1;
        }
    }

    return releasedCount;
}

async function releaseUserPendingReservations(userId, eventId) {
    const activePending = await Booking.find({
        user: userId,
        event: eventId,
        status: 'pending',
        paymentStatus: 'pending',
        inventoryRestored: { $ne: true }
    }).select('_id');

    for (const candidate of activePending) {
        const updated = await Booking.findOneAndUpdate(
            {
                _id: candidate._id,
                user: userId,
                status: 'pending',
                paymentStatus: 'pending',
                inventoryRestored: { $ne: true }
            },
            {
                $set: {
                    status: 'failed',
                    paymentStatus: 'failed',
                    paymentFailureReason: 'Replaced by a new checkout attempt',
                    inventoryRestored: true
                }
            },
            { new: true }
        );

        if (updated && updated.event) {
            await Event.findByIdAndUpdate(updated.event, {
                $inc: { availableTickets: updated.tickets }
            });
        }
    }
}

async function emitBookingConfirmedSideEffects({ app, booking, eventDoc, userId }) {
    const attendee = await User.findById(userId).select('name email');
    const eventTitle = eventDoc?.title || 'Event';
    const eventId = eventDoc?._id || booking.event;

    if (app) {
        emitToUser(app, userId, 'bookingConfirmed', {
            title: 'Booking Confirmed',
            message: `Reserved ${booking.tickets} ticket(s) for "${eventTitle}". Code: ${booking.ticketCode}`,
            bookingId: booking._id,
            eventId,
            ticketCode: booking.ticketCode
        });

        if (eventDoc?.organizer && eventDoc.organizer.toString() !== userId.toString()) {
            emitToUser(app, eventDoc.organizer, 'newBooking', {
                title: 'New Ticket Booking',
                message: `${attendee?.name || 'An attendee'} booked ${booking.tickets} ticket(s) for "${eventTitle}".`,
                bookingId: booking._id,
                eventId,
                tickets: booking.tickets
            });
        }
    }

    if (attendee?.email) {
        void sendBookingConfirmationEmail({
            to: attendee.email,
            name: attendee.name,
            eventTitle,
            tickets: booking.tickets,
            ticketCode: booking.ticketCode,
            totalAmount: booking.totalAmount
        });
    }
}

async function confirmPaidBookingInternal({ booking, paymentEntity, app }) {
    if (booking.status === 'confirmed' && booking.paymentStatus === 'paid') {
        if (booking.razorpayPaymentId && booking.razorpayPaymentId !== paymentEntity.id) {
            const err = new Error('This order is already linked to a different payment.');
            err.statusCode = 409;
            throw err;
        }
        await ensureBookingQrCode(booking);
        await booking.populate('event', 'title category date time venue price image organizer');
        return { booking, alreadyConfirmed: true };
    }

    if (booking.status === 'cancelled') {
        const err = new Error('This booking has already been cancelled.');
        err.statusCode = 400;
        throw err;
    }

    if (paymentEntity.order_id !== booking.razorpayOrderId) {
        const err = new Error('Payment order ID does not match booking order ID.');
        err.statusCode = 400;
        throw err;
    }

    if (
        String(paymentEntity.currency || '').toUpperCase() !== String(booking.currency || 'INR').toUpperCase() ||
        Number(paymentEntity.amount) !== Number(booking.amountPaise)
    ) {
        const err = new Error('Verified payment amount or currency does not match booking total.');
        err.statusCode = 400;
        throw err;
    }

    if (paymentEntity.status === 'failed') {
        const failed = await Booking.findOneAndUpdate(
            {
                _id: booking._id,
                status: 'pending',
                inventoryRestored: { $ne: true }
            },
            {
                $set: {
                    status: 'failed',
                    paymentStatus: 'failed',
                    razorpayPaymentId: paymentEntity.id,
                    paymentFailureReason: paymentEntity.error_description || 'Payment failed at gateway',
                    inventoryRestored: true
                }
            },
            { new: true }
        );
        if (failed && failed.event) {
            await Event.findByIdAndUpdate(failed.event, {
                $inc: { availableTickets: failed.tickets }
            });
        }
        const err = new Error(paymentEntity.error_description || 'Payment failed and was not captured.');
        err.statusCode = 400;
        throw err;
    }

    if (paymentEntity.status !== 'captured') {
        const err = new Error('Payment is not captured yet. Please complete payment or wait for confirmation.');
        err.statusCode = 400;
        throw err;
    }

    const eventId = booking.event?._id || booking.event;
    let reReservedInventory = false;

    if (booking.inventoryRestored) {
        const reReserved = await Event.findOneAndUpdate(
            {
                _id: eventId,
                availableTickets: { $gte: booking.tickets }
            },
            {
                $inc: { availableTickets: -booking.tickets }
            },
            { new: true }
        );

        if (!reReserved) {
            const err = new Error(
                'Ticket reservation expired and seats are no longer available.'
            );
            err.statusCode = 409;
            throw err;
        }
        reReservedInventory = true;
    }

    const ticketCode = crypto.randomUUID();
    const qrCode = await generateTicket({
        ticketCode,
        bookingId: booking._id,
        eventId
    });

    const confirmed = await Booking.findOneAndUpdate(
        {
            _id: booking._id,
            status: { $in: ['pending', 'failed'] },
            paymentStatus: { $ne: 'paid' }
        },
        {
            $set: {
                status: 'confirmed',
                paymentStatus: 'paid',
                razorpayPaymentId: paymentEntity.id,
                paidAt: new Date(),
                ticketCode,
                qrCode,
                inventoryRestored: false,
                paymentFailureReason: ''
            }
        },
        { new: true }
    );

    if (!confirmed) {
        if (reReservedInventory) {
            await Event.findByIdAndUpdate(eventId, {
                $inc: { availableTickets: booking.tickets }
            });
        }
        const latest = await Booking.findById(booking._id).populate(
            'event',
            'title category date time venue price image organizer'
        );
        if (latest && latest.status === 'confirmed' && latest.paymentStatus === 'paid') {
            await ensureBookingQrCode(latest);
            return { booking: latest, alreadyConfirmed: true };
        }
        const err = new Error('Unable to confirm booking due to a concurrent state update.');
        err.statusCode = 409;
        throw err;
    }

    await confirmed.populate('event', 'title category date time venue price image organizer');
    await emitBookingConfirmedSideEffects({
        app,
        booking: confirmed,
        eventDoc: confirmed.event,
        userId: confirmed.user
    });

    return { booking: confirmed, alreadyConfirmed: false };
}

// Book free event tickets atomically with QR code generation & real-time notifications
const createBooking = async (req, res, next) => {
    try {
        const { eventId, tickets } = req.body || {};

        if (!eventId || !mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({
                message: 'Please provide a valid event ID'
            });
        }

        const ticketQty = Number(tickets);
        if (!Number.isInteger(ticketQty) || ticketQty < 1 || ticketQty > 50) {
            return res.status(400).json({
                message: 'Please enter a valid whole number of tickets (1–50)'
            });
        }

        await releaseExpiredPendingBookings(eventId);

        const existingEvent = await Event.findById(eventId);
        if (!existingEvent) {
            return res.status(404).json({
                message: 'Event not found'
            });
        }

        if (Number(existingEvent.price) > 0) {
            return res.status(400).json({
                message: 'Paid events require Razorpay payment verification before booking confirmation.'
            });
        }

        const event = await Event.findOneAndUpdate(
            {
                _id: eventId,
                availableTickets: { $gte: ticketQty }
            },
            {
                $inc: { availableTickets: -ticketQty }
            },
            { new: true }
        );

        if (!event) {
            return res.status(400).json({
                message:
                    existingEvent.availableTickets === 0
                        ? 'Sorry, this event is sold out'
                        : `Only ${existingEvent.availableTickets} ticket(s) available`
            });
        }

        const bookingId = new mongoose.Types.ObjectId();
        const ticketCode = crypto.randomUUID();

        let booking;
        try {
            const qrCode = await generateTicket({
                ticketCode,
                bookingId,
                eventId: event._id
            });

            booking = await Booking.create({
                _id: bookingId,
                user: req.user,
                event: event._id,
                tickets: ticketQty,
                totalAmount: 0,
                amountPaise: 0,
                currency: 'INR',
                status: 'confirmed',
                paymentStatus: 'not_required',
                paymentProvider: 'none',
                ticketCode,
                qrCode
            });
        } catch (err) {
            await Event.findByIdAndUpdate(event._id, {
                $inc: { availableTickets: ticketQty }
            });
            throw err;
        }

        await booking.populate('event', 'title category date time venue price image organizer');
        await emitBookingConfirmedSideEffects({
            app: req.app,
            booking,
            eventDoc: event,
            userId: req.user
        });

        return res.status(201).json({
            message: 'Tickets booked successfully',
            booking
        });
    } catch (error) {
        return next(error);
    }
};

// Create a Razorpay Test-Mode order and reserve inventory for a paid event
const createPaymentOrder = async (req, res, next) => {
    try {
        if (!isRazorpayConfigured()) {
            return res.status(503).json({
                message: 'Online payments are not configured on the server yet. Please add Razorpay test credentials.'
            });
        }

        const { eventId, tickets } = req.body || {};

        if (!eventId || !mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({
                message: 'Please provide a valid event ID'
            });
        }

        const ticketQty = Number(tickets);
        if (!Number.isInteger(ticketQty) || ticketQty < 1 || ticketQty > 50) {
            return res.status(400).json({
                message: 'Please enter a valid whole number of tickets (1–50)'
            });
        }

        await releaseExpiredPendingBookings(eventId);
        await releaseUserPendingReservations(req.user, eventId);

        const existingEvent = await Event.findById(eventId);
        if (!existingEvent) {
            return res.status(404).json({
                message: 'Event not found'
            });
        }

        const unitPrice = Number(existingEvent.price || 0);
        if (unitPrice <= 0) {
            return res.status(400).json({
                message: 'Free events do not require payment. Please book directly.'
            });
        }

        const unitPaise = Math.round(unitPrice * 100);
        const amountPaise = unitPaise * ticketQty;
        const totalAmount = Number((amountPaise / 100).toFixed(2));

        if (!Number.isInteger(amountPaise) || amountPaise < 100) {
            return res.status(400).json({
                message: 'Minimum payable amount for online checkout is ₹1.'
            });
        }

        const event = await Event.findOneAndUpdate(
            {
                _id: eventId,
                availableTickets: { $gte: ticketQty }
            },
            {
                $inc: { availableTickets: -ticketQty }
            },
            { new: true }
        );

        if (!event) {
            return res.status(400).json({
                message:
                    existingEvent.availableTickets === 0
                        ? 'Sorry, this event is sold out'
                        : `Only ${existingEvent.availableTickets} ticket(s) available`
            });
        }

        const bookingId = new mongoose.Types.ObjectId();
        const expiresAt = new Date(Date.now() + PENDING_RESERVATION_MS);

        let order;
        try {
            order = await createOrder({
                amountPaise,
                currency: 'INR',
                receipt: `eh_${bookingId.toString().slice(-12)}`,
                notes: {
                    bookingId: bookingId.toString(),
                    eventId: event._id.toString(),
                    userId: req.user.toString(),
                    tickets: String(ticketQty)
                }
            });

            await Booking.create({
                _id: bookingId,
                user: req.user,
                event: event._id,
                tickets: ticketQty,
                totalAmount,
                amountPaise,
                currency: 'INR',
                status: 'pending',
                paymentStatus: 'pending',
                paymentProvider: 'razorpay',
                razorpayOrderId: order.id,
                paymentExpiresAt: expiresAt
            });
        } catch (err) {
            await Event.findByIdAndUpdate(event._id, {
                $inc: { availableTickets: ticketQty }
            });
            if (!order) {
                return res.status(502).json({
                    message:
                        err?.error?.description ||
                        err?.message ||
                        'Unable to initialize payment order with Razorpay.'
                });
            }
            throw err;
        }

        const attendee = await User.findById(req.user).select('name email');

        return res.status(201).json({
            bookingId,
            orderId: order.id,
            amount: amountPaise,
            totalAmount,
            currency: 'INR',
            keyId: getRazorpayKeyId(),
            expiresAt,
            event: {
                _id: event._id,
                title: event.title,
                venue: event.venue,
                date: event.date,
                time: event.time,
                price: event.price
            },
            prefill: {
                name: attendee?.name || '',
                email: attendee?.email || ''
            }
        });
    } catch (error) {
        return next(error);
    }
};

// Verify Razorpay checkout callback signature + live payment capture and confirm booking
const verifyPayment = async (req, res, next) => {
    try {
        if (!isRazorpayConfigured()) {
            return res.status(503).json({
                message: 'Razorpay payment verification is not configured on the server.'
            });
        }

        const {
            bookingId,
            razorpay_order_id: orderId,
            razorpay_payment_id: paymentId,
            razorpay_signature: signature
        } = req.body || {};

        if (
            typeof orderId !== 'string' ||
            !orderId.trim() ||
            typeof paymentId !== 'string' ||
            !paymentId.trim() ||
            typeof signature !== 'string' ||
            !signature.trim()
        ) {
            return res.status(400).json({
                message: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.'
            });
        }

        if (bookingId !== undefined && !mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                message: 'Invalid booking ID format.'
            });
        }

        const booking = await Booking.findOne({ razorpayOrderId: { $eq: orderId.trim() } });
        if (!booking) {
            return res.status(404).json({
                message: 'Payment booking record not found.'
            });
        }

        if (bookingId && booking._id.toString() !== bookingId.toString()) {
            return res.status(400).json({
                message: 'Booking ID does not match the payment order.'
            });
        }

        if (booking.user.toString() !== req.user.toString()) {
            return res.status(403).json({
                message: 'You are not authorized to verify this booking payment.'
            });
        }

        const signatureValid = verifyPaymentSignature({
            orderId: orderId.trim(),
            paymentId: paymentId.trim(),
            signature: signature.trim()
        });

        if (!signatureValid) {
            return res.status(400).json({
                message: 'Payment signature verification failed. Booking was not confirmed.'
            });
        }

        if (booking.status === 'confirmed' && booking.paymentStatus === 'paid') {
            if (booking.razorpayPaymentId === paymentId.trim()) {
                await ensureBookingQrCode(booking);
                await booking.populate('event', 'title category date time venue price image organizer');
                return res.status(200).json({
                    message: 'Payment already verified and booking confirmed.',
                    booking,
                    alreadyConfirmed: true
                });
            }
            return res.status(409).json({
                message: 'This booking order is already paid under a different payment ID.'
            });
        }

        let paymentEntity;
        try {
            paymentEntity = await fetchPayment(paymentId.trim());
        } catch (err) {
            return res.status(502).json({
                message:
                    err?.error?.description ||
                    'Unable to confirm payment status with Razorpay.'
            });
        }

        const { booking: confirmedBooking, alreadyConfirmed } =
            await confirmPaidBookingInternal({
                booking,
                paymentEntity,
                app: req.app
            });

        return res.status(200).json({
            message: alreadyConfirmed
                ? 'Payment already verified and booking confirmed.'
                : 'Payment verified and booking confirmed.',
            booking: confirmedBooking,
            alreadyConfirmed
        });
    } catch (error) {
        if (error?.statusCode) {
            return res.status(error.statusCode).json({
                message: error.message
            });
        }
        return next(error);
    }
};

// Mark an abandoned or failed pending checkout as failed and release reserved seats once
const markPaymentFailed = async (req, res, next) => {
    try {
        const { bookingId, reason } = req.body || {};

        if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                message: 'Valid booking ID is required.'
            });
        }

        const existing = await Booking.findById(bookingId);
        if (!existing) {
            return res.status(404).json({
                message: 'Booking record not found.'
            });
        }

        if (existing.user.toString() !== req.user.toString()) {
            return res.status(403).json({
                message: 'You are not authorized to update this booking.'
            });
        }

        if (existing.status === 'confirmed' && existing.paymentStatus === 'paid') {
            return res.status(200).json({
                message: 'Booking is already confirmed.',
                booking: existing
            });
        }

        const failureReason =
            typeof reason === 'string' && reason.trim()
                ? reason.trim().slice(0, 240)
                : 'Checkout cancelled or payment not completed.';

        const updated = await Booking.findOneAndUpdate(
            {
                _id: existing._id,
                user: req.user,
                status: 'pending',
                inventoryRestored: { $ne: true }
            },
            {
                $set: {
                    status: 'failed',
                    paymentStatus: 'failed',
                    paymentFailureReason: failureReason,
                    inventoryRestored: true
                }
            },
            { new: true }
        );

        if (updated && updated.event) {
            await Event.findByIdAndUpdate(updated.event, {
                $inc: { availableTickets: updated.tickets }
            });
        }

        return res.status(200).json({
            message: failureReason,
            booking: updated || existing
        });
    } catch (error) {
        return next(error);
    }
};

// Get payment status for a user's booking (with optional Razorpay reconciliation if pending)
const getPaymentStatus = async (req, res, next) => {
    try {
        const { bookingId } = req.params;
        if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                message: 'Invalid booking ID format.'
            });
        }

        await releaseExpiredPendingBookings();

        let booking = await Booking.findById(bookingId).populate(
            'event',
            'title category date time venue price image organizer'
        );
        if (!booking) {
            return res.status(404).json({
                message: 'Booking not found.'
            });
        }

        if (booking.user.toString() !== req.user.toString()) {
            return res.status(403).json({
                message: 'You are not authorized to access this booking status.'
            });
        }

        if (
            booking.status === 'pending' &&
            booking.razorpayOrderId &&
            isRazorpayConfigured()
        ) {
            try {
                const orderPayments = await fetchOrderPayments(booking.razorpayOrderId);
                const captured = Array.isArray(orderPayments?.items)
                    ? orderPayments.items.find((p) => p.status === 'captured')
                    : null;
                if (captured) {
                    const result = await confirmPaidBookingInternal({
                        booking,
                        paymentEntity: captured,
                        app: req.app
                    });
                    booking = result.booking;
                }
            } catch {
                // Keep stored status if Razorpay lookup fails transiently
            }
        }

        if (booking.status === 'confirmed') {
            await ensureBookingQrCode(booking);
        }

        return res.status(200).json({
            bookingId: booking._id,
            status: booking.status,
            paymentStatus: booking.paymentStatus,
            refundStatus: booking.refundStatus,
            totalAmount: booking.totalAmount,
            amountPaise: booking.amountPaise,
            currency: booking.currency,
            razorpayOrderId: booking.razorpayOrderId,
            razorpayPaymentId: booking.razorpayPaymentId,
            paymentFailureReason: booking.paymentFailureReason,
            expiresAt: booking.paymentExpiresAt,
            ticketCode: booking.status === 'confirmed' ? booking.ticketCode : undefined,
            qrCode: booking.status === 'confirmed' ? booking.qrCode : undefined,
            booking
        });
    } catch (error) {
        return next(error);
    }
};

// Get logged-in user's booking history
const getMyBookings = async (req, res, next) => {
    try {
        await releaseExpiredPendingBookings();

        const bookings = await Booking.find({ user: req.user })
            .populate('event', 'title category date time venue price image organizer')
            .sort({ createdAt: -1 });

        await Promise.all(
            bookings.map((b) =>
                b.status === 'confirmed' ? ensureBookingQrCode(b) : Promise.resolve(b)
            )
        );

        return res.status(200).json(bookings);
    } catch (error) {
        return next(error);
    }
};

// Cancel an eligible confirmed booking atomically (with Razorpay refund for paid bookings)
const cancelBooking = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid booking ID format'
            });
        }

        const existing = await Booking.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({
                message: 'Booking not found'
            });
        }

        if (existing.user.toString() !== req.user.toString()) {
            return res.status(403).json({
                message: 'You are not authorized to cancel this booking'
            });
        }

        if (existing.status === 'cancelled') {
            return res.status(400).json({
                message: 'This booking is already cancelled'
            });
        }

        if (existing.status !== 'confirmed') {
            return res.status(400).json({
                message: 'Only confirmed bookings can be cancelled'
            });
        }

        const isPaidBooking =
            existing.paymentProvider === 'razorpay' &&
            existing.paymentStatus === 'paid' &&
            Number(existing.amountPaise || 0) > 0;

        let booking;
        let responseMessage = 'Booking cancelled successfully';

        if (!isPaidBooking) {
            booking = await Booking.findOneAndUpdate(
                {
                    _id: req.params.id,
                    user: req.user,
                    status: 'confirmed',
                    inventoryRestored: { $ne: true }
                },
                {
                    $set: {
                        status: 'cancelled',
                        cancelledAt: new Date(),
                        inventoryRestored: true
                    }
                },
                { new: true }
            ).populate('event', 'title category date time venue price organizer');

            if (!booking) {
                return res.status(400).json({
                    message: 'Booking could not be cancelled'
                });
            }
        } else {
            if (
                existing.refundStatus === 'processed' ||
                existing.refundStatus === 'pending' ||
                Boolean(existing.refundId)
            ) {
                return res.status(400).json({
                    message: 'A refund has already been initiated or processed for this booking.'
                });
            }

            if (!existing.razorpayPaymentId) {
                return res.status(400).json({
                    message: 'Cannot issue refund because the Razorpay payment reference is missing.'
                });
            }

            if (!isRazorpayConfigured()) {
                return res.status(503).json({
                    message:
                        'Razorpay payment gateway is not configured to process refunds right now.'
                });
            }

            const refundLock = await Booking.findOneAndUpdate(
                {
                    _id: req.params.id,
                    user: req.user,
                    status: 'confirmed',
                    paymentStatus: 'paid',
                    refundStatus: 'none'
                },
                {
                    $set: {
                        refundStatus: 'pending',
                        paymentStatus: 'refund_pending'
                    }
                },
                { new: true }
            );

            if (!refundLock) {
                return res.status(409).json({
                    message: 'Refund is already in progress or booking state changed.'
                });
            }

            let refund;
            try {
                refund = await createRefund({
                    paymentId: existing.razorpayPaymentId,
                    amountPaise: existing.amountPaise,
                    notes: {
                        bookingId: existing._id.toString(),
                        eventId: existing.event.toString(),
                        userId: req.user.toString()
                    }
                });
            } catch (refundErr) {
                const reason =
                    refundErr?.error?.description ||
                    refundErr?.message ||
                    'Razorpay refund request failed';
                await Booking.findByIdAndUpdate(existing._id, {
                    $set: {
                        refundStatus: 'none',
                        paymentStatus: 'paid',
                        refundFailureReason: reason
                    }
                });
                return res.status(502).json({
                    message: `${reason}. Your booking remains confirmed; please retry cancellation.`
                });
            }

            const isProcessed = refund?.status === 'processed';
            booking = await Booking.findOneAndUpdate(
                {
                    _id: existing._id,
                    user: req.user,
                    status: 'confirmed'
                },
                {
                    $set: {
                        status: 'cancelled',
                        cancelledAt: new Date(),
                        refundId: refund.id,
                        refundAmountPaise: Number(refund.amount || existing.amountPaise),
                        refundStatus: isProcessed ? 'processed' : 'pending',
                        paymentStatus: isProcessed ? 'refunded' : 'refund_pending',
                        refundedAt: isProcessed ? new Date() : undefined,
                        refundFailureReason: '',
                        inventoryRestored: true
                    }
                },
                { new: true }
            ).populate('event', 'title category date time venue price organizer');

            responseMessage = isProcessed
                ? 'Booking cancelled and refund processed via Razorpay.'
                : 'Booking cancelled and refund initiated with Razorpay (pending settlement).';
        }

        const eventId = booking.event?._id || booking.event;
        if (eventId) {
            await Event.findByIdAndUpdate(eventId, {
                $inc: { availableTickets: booking.tickets }
            });
        }

        const attendee = await User.findById(req.user).select('name email');
        const eventTitle = booking.event?.title || 'Event';

        emitToUser(req.app, req.user, 'notification', {
            title: 'Booking Cancelled',
            message: isPaidBooking
                ? `Your ${booking.tickets} ticket(s) for "${eventTitle}" were cancelled. Refund status: ${booking.refundStatus}.`
                : `Your ${booking.tickets} ticket(s) for "${eventTitle}" were cancelled.`,
            bookingId: booking._id,
            eventId
        });

        const organizerId = booking.event?.organizer;
        if (organizerId && organizerId.toString() !== req.user.toString()) {
            emitToUser(req.app, organizerId, 'notification', {
                title: 'Booking Cancelled',
                message: `${attendee?.name || 'An attendee'} cancelled ${booking.tickets} ticket(s) for "${eventTitle}".`,
                bookingId: booking._id,
                eventId
            });
        }

        if (attendee?.email) {
            void sendBookingCancellationEmail({
                to: attendee.email,
                name: attendee.name,
                eventTitle,
                tickets: booking.tickets,
                ticketCode: booking.ticketCode || 'N/A'
            });
        }

        return res.status(200).json({
            message: responseMessage,
            booking
        });
    } catch (error) {
        return next(error);
    }
};

// Razorpay server-to-server webhook handler (verified with raw body + X-Razorpay-Signature)
const handleRazorpayWebhook = async (req, res, next) => {
    try {
        if (!isWebhookConfigured()) {
            return res.status(503).json({
                message: 'Razorpay webhook verification is not configured.'
            });
        }

        const signature = req.headers['x-razorpay-signature'];
        const rawBody = Buffer.isBuffer(req.body)
            ? req.body
            : typeof req.body === 'string'
              ? req.body
              : JSON.stringify(req.body || {});

        const validSignature = verifyWebhookSignature({ rawBody, signature });
        if (!validSignature) {
            return res.status(400).json({
                message: 'Invalid Razorpay webhook signature.'
            });
        }

        let payload;
        try {
            payload = JSON.parse(
                Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody)
            );
        } catch {
            return res.status(400).json({
                message: 'Invalid JSON webhook payload.'
            });
        }

        const eventType = payload?.event;

        if (eventType === 'payment.captured') {
            const paymentEntity = payload?.payload?.payment?.entity;
            if (paymentEntity?.order_id) {
                const booking = await Booking.findOne({
                    razorpayOrderId: { $eq: String(paymentEntity.order_id) }
                });
                if (booking && booking.status !== 'confirmed' && booking.status !== 'cancelled') {
                    try {
                        await confirmPaidBookingInternal({
                            booking,
                            paymentEntity,
                            app: req.app
                        });
                    } catch {
                        // Do not return 5xx on permanent mismatch errors so Razorpay doesn't endlessly retry invalid amounts
                    }
                }
            }
        } else if (eventType === 'payment.failed') {
            const paymentEntity = payload?.payload?.payment?.entity;
            if (paymentEntity?.order_id) {
                const failed = await Booking.findOneAndUpdate(
                    {
                        razorpayOrderId: { $eq: String(paymentEntity.order_id) },
                        status: 'pending',
                        inventoryRestored: { $ne: true }
                    },
                    {
                        $set: {
                            status: 'failed',
                            paymentStatus: 'failed',
                            razorpayPaymentId: paymentEntity.id || undefined,
                            paymentFailureReason:
                                paymentEntity.error_description || 'Payment failed',
                            inventoryRestored: true
                        }
                    },
                    { new: true }
                );
                if (failed && failed.event) {
                    await Event.findByIdAndUpdate(failed.event, {
                        $inc: { availableTickets: failed.tickets }
                    });
                }
            }
        } else if (eventType === 'refund.processed' || eventType === 'refund.failed') {
            const refundEntity = payload?.payload?.refund?.entity;
            if (refundEntity?.payment_id || refundEntity?.id) {
                const query = refundEntity.id
                    ? {
                          $or: [
                              { refundId: String(refundEntity.id) },
                              { razorpayPaymentId: String(refundEntity.payment_id) }
                          ]
                      }
                    : { razorpayPaymentId: String(refundEntity.payment_id) };

                if (eventType === 'refund.processed') {
                    await Booking.findOneAndUpdate(query, {
                        $set: {
                            refundId: refundEntity.id,
                            refundStatus: 'processed',
                            paymentStatus: 'refunded',
                            refundedAt: new Date(),
                            refundFailureReason: ''
                        }
                    });
                } else {
                    await Booking.findOneAndUpdate(query, {
                        $set: {
                            refundId: refundEntity.id,
                            refundStatus: 'failed',
                            paymentStatus: 'refund_failed',
                            refundFailureReason: 'Refund failed at payment gateway'
                        }
                    });
                }
            }
        }

        return res.status(200).json({
            received: true,
            event: eventType
        });
    } catch (error) {
        return next(error);
    }
};

// Organizer-only: list confirmed and cancelled bookings for an owned event
const getEventAttendees = async (req, res, next) => {
    try {
        const { eventId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(eventId)) {
            return res.status(400).json({
                message: 'Invalid event ID format'
            });
        }

        const event = await Event.findById(eventId);
        if (!event) {
            return res.status(404).json({
                message: 'Event not found'
            });
        }

        if (event.organizer.toString() !== req.user.toString()) {
            return res.status(403).json({
                message: 'You are not authorized to view attendees for this event'
            });
        }

        const bookings = await Booking.find({
            event: eventId,
            status: { $in: ['confirmed', 'cancelled'] }
        })
            .populate('user', 'name email')
            .populate('event', 'title date time venue')
            .sort({ createdAt: -1 });

        return res.status(200).json(bookings);
    } catch (error) {
        return next(error);
    }
};

// Get individual QR ticket details (booking owner or event organizer only, confirmed bookings only)
const getBookingTicket = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid booking ID format'
            });
        }

        const booking = await Booking.findById(req.params.id)
            .populate('event', 'title category date time venue price organizer')
            .populate('user', 'name email');

        if (!booking) {
            return res.status(404).json({
                message: 'Ticket booking not found'
            });
        }

        const isBookingOwner = booking.user?._id?.toString() === req.user.toString();
        const isEventOrganizer =
            req.userRole === 'organizer' &&
            booking.event?.organizer?.toString() === req.user.toString();

        if (!isBookingOwner && !isEventOrganizer) {
            return res.status(403).json({
                message: 'You are not authorized to access this ticket'
            });
        }

        if (booking.status !== 'confirmed') {
            return res.status(400).json({
                message: 'QR ticket is only issued for confirmed bookings.'
            });
        }

        await ensureBookingQrCode(booking);

        return res.status(200).json({
            bookingId: booking._id,
            ticketCode: booking.ticketCode,
            status: booking.status,
            paymentStatus: booking.paymentStatus,
            tickets: booking.tickets,
            totalAmount: booking.totalAmount,
            qrCode: booking.qrCode,
            event: booking.event,
            user: booking.user
        });
    } catch (error) {
        return next(error);
    }
};

// Organizer-only: verify ticket by ticketCode
const verifyTicket = async (req, res, next) => {
    try {
        const rawCode = req.params.ticketCode || req.body?.ticketCode;
        if (typeof rawCode !== 'string' || !rawCode.trim()) {
            return res.status(400).json({
                valid: false,
                message: 'Ticket code is required for verification'
            });
        }

        const ticketCode = rawCode.trim();
        if (!TICKET_CODE_REGEX.test(ticketCode)) {
            return res.status(400).json({
                valid: false,
                message: 'Invalid ticket code format'
            });
        }

        const booking = await Booking.findOne({ ticketCode: { $eq: ticketCode } })
            .populate('event', 'title date time venue organizer')
            .populate('user', 'name email');

        if (!booking) {
            return res.status(404).json({
                valid: false,
                message: 'Ticket not found'
            });
        }

        if (!booking.event) {
            return res.status(404).json({
                valid: false,
                message: 'Associated event no longer exists'
            });
        }

        if (booking.event.organizer?.toString() !== req.user.toString()) {
            return res.status(403).json({
                valid: false,
                message: 'You are not authorized to verify tickets for this event'
            });
        }

        const isConfirmed = booking.status === 'confirmed';

        return res.status(200).json({
            valid: isConfirmed,
            status: booking.status,
            paymentStatus: booking.paymentStatus,
            message: isConfirmed
                ? 'Ticket is valid and confirmed for entry.'
                : booking.status === 'cancelled'
                  ? 'This booking has been cancelled and is not valid for entry.'
                  : 'Payment has not been confirmed for this booking.',
            ticketCode: booking.ticketCode,
            tickets: booking.tickets,
            totalAmount: booking.totalAmount,
            bookedAt: booking.createdAt,
            attendee: booking.user,
            event: {
                _id: booking.event._id,
                title: booking.event.title,
                date: booking.event.date,
                time: booking.event.time,
                venue: booking.event.venue
            }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    createBooking,
    createPaymentOrder,
    verifyPayment,
    markPaymentFailed,
    getPaymentStatus,
    handleRazorpayWebhook,
    releaseExpiredPendingBookings,
    getMyBookings,
    cancelBooking,
    getEventAttendees,
    getBookingTicket,
    verifyTicket
};