const crypto = require('crypto');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Event = require('../models/Event');
const User = require('../models/User');
const generateTicket = require('../utils/generateTicket');
const { eventBus, registerEventListeners } = require('../events/eventBus');

const PENDING_RESERVATION_MS = 15 * 60 * 1000;
const TICKET_CODE_REGEX = /^[A-Za-z0-9_-]{4,128}$/;
const ALLOWED_DEMO_METHODS = new Set(['demo_card', 'demo_upi']);

function generateDemoCode(prefix) {
    return `${prefix}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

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

function sanitizeBookingForResponse(booking) {
    if (!booking) return booking;
    const plain =
        typeof booking.toObject === 'function' ? booking.toObject() : { ...booking };
    if (plain.status !== 'confirmed') {
        delete plain.qrCode;
    }
    return plain;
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
                    paymentFailureReason: 'Demo payment session expired before completion',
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
                    paymentFailureReason: 'Replaced by a new demo checkout attempt',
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
    if (app) registerEventListeners(app);
    eventBus.emit('booking:confirmed', {
        app,
        booking,
        eventDoc,
        attendee,
        userId
    });
}

// Book free event tickets atomically with QR code generation & real-time notifications
const createBooking = async (req, res, next) => {
    try {
        const { eventId, tickets } = req.body || {};

        if (!eventId || typeof eventId !== 'string' || !mongoose.Types.ObjectId.isValid(eventId)) {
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
                message: 'Paid events require completing the demo payment checkout before booking confirmation.'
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
                paymentMethod: 'none',
                isSimulatedPayment: false,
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

// Create a simulated demo payment session and reserve inventory atomically for a paid event
const createPaymentOrder = async (req, res, next) => {
    try {
        const { eventId, tickets } = req.body || {};

        if (!eventId || typeof eventId !== 'string' || !mongoose.Types.ObjectId.isValid(eventId)) {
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

        // Always compute pricing strictly from MongoDB event record — never trust client totals
        const unitPrice = Number(existingEvent.price || 0);
        if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
            return res.status(400).json({
                message: 'Free events do not require payment. Please book directly.'
            });
        }

        const unitPaise = Math.round(unitPrice * 100);
        const amountPaise = unitPaise * ticketQty;
        const totalAmount = Number((amountPaise / 100).toFixed(2));

        if (!Number.isInteger(amountPaise) || amountPaise < 100) {
            return res.status(400).json({
                message: 'Minimum payable amount for demo checkout is ₹1.'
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
        const paymentSessionId = generateDemoCode('DEMO-SESS');
        const expiresAt = new Date(Date.now() + PENDING_RESERVATION_MS);

        try {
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
                paymentProvider: 'demo_gateway',
                paymentMethod: 'none',
                paymentSessionId,
                isSimulatedPayment: true,
                paymentExpiresAt: expiresAt
            });
        } catch (err) {
            await Event.findByIdAndUpdate(event._id, {
                $inc: { availableTickets: ticketQty }
            });
            throw err;
        }

        return res.status(201).json({
            bookingId,
            paymentSessionId,
            tickets: ticketQty,
            unitPrice,
            subtotal: totalAmount,
            totalAmount,
            amountPaise,
            currency: 'INR',
            expiresAt,
            isSimulatedPayment: true,
            disclaimer: 'DEMO PAYMENT — NO REAL MONEY WILL BE CHARGED',
            event: {
                _id: event._id,
                title: event.title,
                venue: event.venue,
                date: event.date,
                time: event.time,
                price: unitPrice
            }
        });
    } catch (error) {
        return next(error);
    }
};

// Confirm simulated demo payment on the backend, issue QR ticket & ticketCode only after confirmation
const confirmPayment = async (req, res, next) => {
    try {
        const { bookingId, paymentMethod, amount, totalAmount } = req.body || {};

        if (!bookingId || typeof bookingId !== 'string' || !mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                message: 'Valid booking ID is required.'
            });
        }

        if (typeof paymentMethod !== 'string' || !ALLOWED_DEMO_METHODS.has(paymentMethod.trim())) {
            return res.status(400).json({
                message: 'Please select a valid demo payment method (Demo Card or Demo UPI).'
            });
        }

        const normalizedMethod = paymentMethod.trim();

        const booking = await Booking.findById(bookingId);
        if (!booking) {
            return res.status(404).json({
                message: 'Payment booking record not found.'
            });
        }

        if (booking.user.toString() !== req.user.toString()) {
            return res.status(403).json({
                message: 'You are not authorized to confirm payment for this booking.'
            });
        }

        // Reject any client-side attempt to tamper with payable amount
        if (amount !== undefined && Number(amount) !== Number(booking.totalAmount)) {
            return res.status(400).json({
                message: 'Submitted payment amount does not match the server-calculated booking total.'
            });
        }
        if (totalAmount !== undefined && Number(totalAmount) !== Number(booking.totalAmount)) {
            return res.status(400).json({
                message: 'Submitted total amount does not match the server-calculated booking total.'
            });
        }

        if (booking.status === 'confirmed' || booking.paymentStatus === 'paid') {
            return res.status(409).json({
                message: 'This booking payment has already been confirmed.'
            });
        }

        if (
            booking.status === 'cancelled' ||
            booking.status === 'failed' ||
            booking.paymentStatus === 'failed' ||
            booking.paymentStatus === 'refunded'
        ) {
            return res.status(400).json({
                message: 'This demo payment session is no longer active. Please start a new checkout.'
            });
        }

        if (booking.paymentExpiresAt && booking.paymentExpiresAt <= new Date()) {
            const expired = await Booking.findOneAndUpdate(
                {
                    _id: booking._id,
                    user: req.user,
                    status: 'pending',
                    paymentStatus: 'pending',
                    inventoryRestored: { $ne: true }
                },
                {
                    $set: {
                        status: 'failed',
                        paymentStatus: 'failed',
                        paymentFailureReason: 'Demo payment session expired before completion',
                        inventoryRestored: true
                    }
                },
                { new: true }
            );
            if (expired && expired.event) {
                await Event.findByIdAndUpdate(expired.event, {
                    $inc: { availableTickets: expired.tickets }
                });
            }
            return res.status(400).json({
                message: 'Demo payment session expired before completion. Reserved tickets have been released.'
            });
        }

        // Re-verify event price from DB for defense-in-depth
        const eventDoc = await Event.findById(booking.event);
        if (!eventDoc) {
            return res.status(404).json({
                message: 'Associated event no longer exists.'
            });
        }

        const expectedPaise = Math.round(Number(eventDoc.price || 0) * 100) * Number(booking.tickets);
        const expectedTotal = Number((expectedPaise / 100).toFixed(2));
        if (expectedPaise <= 0 || Number(booking.amountPaise) !== expectedPaise) {
            return res.status(409).json({
                message: 'Booking total could not be reconciled with current event pricing.'
            });
        }

        const ticketCode = crypto.randomUUID();
        const paymentReference = generateDemoCode('DEMO-PAY');
        const qrCode = await generateTicket({
            ticketCode,
            bookingId: booking._id,
            eventId: eventDoc._id
        });

        const confirmed = await Booking.findOneAndUpdate(
            {
                _id: booking._id,
                user: req.user,
                status: 'pending',
                paymentStatus: 'pending'
            },
            {
                $set: {
                    status: 'confirmed',
                    paymentStatus: 'paid',
                    paymentProvider: 'demo_gateway',
                    paymentMethod: normalizedMethod,
                    paymentReference,
                    isSimulatedPayment: true,
                    totalAmount: expectedTotal,
                    amountPaise: expectedPaise,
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
            return res.status(409).json({
                message: 'This booking payment has already been processed or closed.'
            });
        }

        await confirmed.populate('event', 'title category date time venue price image organizer');
        await emitBookingConfirmedSideEffects({
            app: req.app,
            booking: confirmed,
            eventDoc: confirmed.event,
            userId: req.user
        });

        return res.status(200).json({
            message: 'Demo payment successful and booking confirmed.',
            booking: confirmed
        });
    } catch (error) {
        return next(error);
    }
};

// Mark a pending simulated checkout as failed/cancelled and release reserved seats once
const markPaymentFailed = async (req, res, next) => {
    try {
        const { bookingId, reason, outcome } = req.body || {};

        if (!bookingId || typeof bookingId !== 'string' || !mongoose.Types.ObjectId.isValid(bookingId)) {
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

        if (existing.status === 'confirmed' || existing.paymentStatus === 'paid') {
            return res.status(409).json({
                message: 'Confirmed bookings cannot be marked as failed; cancel the booking instead.'
            });
        }

        if (existing.status === 'cancelled' || existing.paymentStatus === 'refunded') {
            return res.status(400).json({
                message: 'Cancelled bookings cannot be updated.'
            });
        }

        const defaultReason =
            outcome === 'cancelled'
                ? 'Demo payment cancelled by user before completion.'
                : 'Simulated payment failure triggered in demo gateway.';

        const failureReason =
            typeof reason === 'string' && reason.trim()
                ? reason.trim().slice(0, 240)
                : defaultReason;

        const updated = await Booking.findOneAndUpdate(
            {
                _id: existing._id,
                user: req.user,
                status: 'pending',
                paymentStatus: 'pending',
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

        let restoredInventory = false;
        if (updated && updated.event) {
            await Event.findByIdAndUpdate(updated.event, {
                $inc: { availableTickets: updated.tickets }
            });
            restoredInventory = true;
        }

        return res.status(200).json({
            message: failureReason,
            inventoryRestored: restoredInventory,
            booking: sanitizeBookingForResponse(updated || existing)
        });
    } catch (error) {
        return next(error);
    }
};

// Get payment status for a user's booking
const getPaymentStatus = async (req, res, next) => {
    try {
        const { bookingId } = req.params;
        if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).json({
                message: 'Invalid booking ID format.'
            });
        }

        await releaseExpiredPendingBookings();

        const booking = await Booking.findById(bookingId).populate(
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

        if (booking.status === 'confirmed') {
            await ensureBookingQrCode(booking);
        }

        return res.status(200).json({
            bookingId: booking._id,
            status: booking.status,
            paymentStatus: booking.paymentStatus,
            paymentProvider: booking.paymentProvider,
            paymentMethod: booking.paymentMethod,
            paymentSessionId: booking.paymentSessionId,
            paymentReference: booking.paymentReference,
            isSimulatedPayment: booking.isSimulatedPayment,
            refundStatus: booking.refundStatus,
            refundId: booking.refundId,
            isSimulatedRefund: booking.isSimulatedRefund,
            totalAmount: booking.totalAmount,
            amountPaise: booking.amountPaise,
            currency: booking.currency,
            paymentFailureReason: booking.paymentFailureReason,
            expiresAt: booking.paymentExpiresAt,
            ticketCode: booking.status === 'confirmed' ? booking.ticketCode : undefined,
            qrCode: booking.status === 'confirmed' ? booking.qrCode : undefined,
            booking: sanitizeBookingForResponse(booking)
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

        return res.status(200).json(bookings.map((b) => sanitizeBookingForResponse(b)));
    } catch (error) {
        return next(error);
    }
};

// Cancel an eligible confirmed booking atomically (with simulated refund for paid demo bookings)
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

        if (
            existing.status === 'cancelled' ||
            existing.paymentStatus === 'refunded' ||
            existing.refundStatus === 'processed' ||
            Boolean(existing.refundId)
        ) {
            return res.status(409).json({
                message: 'This booking has already been cancelled and refunded.'
            });
        }

        if (existing.status !== 'confirmed') {
            return res.status(400).json({
                message: 'Only confirmed bookings can be cancelled'
            });
        }

        const isPaidBooking =
            existing.paymentStatus === 'paid' &&
            (Number(existing.amountPaise || 0) > 0 || Number(existing.totalAmount || 0) > 0);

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
                        qrCode: '',
                        inventoryRestored: true
                    }
                },
                { new: true }
            ).populate('event', 'title category date time venue price organizer');

            if (!booking) {
                return res.status(409).json({
                    message: 'Booking could not be cancelled or was already cancelled.'
                });
            }
        } else {
            const refundId = generateDemoCode('DEMO-REF');
            const refundAmountPaise =
                Number(existing.amountPaise || 0) ||
                Math.round(Number(existing.totalAmount || 0) * 100);

            booking = await Booking.findOneAndUpdate(
                {
                    _id: existing._id,
                    user: req.user,
                    status: 'confirmed',
                    paymentStatus: 'paid',
                    refundStatus: { $ne: 'processed' },
                    inventoryRestored: { $ne: true }
                },
                {
                    $set: {
                        status: 'cancelled',
                        cancelledAt: new Date(),
                        paymentStatus: 'refunded',
                        refundStatus: 'processed',
                        isSimulatedRefund: true,
                        refundId,
                        refundAmountPaise,
                        refundedAt: new Date(),
                        qrCode: '',
                        inventoryRestored: true
                    }
                },
                { new: true }
            ).populate('event', 'title category date time venue price organizer');

            if (!booking) {
                return res.status(409).json({
                    message: 'Simulated refund has already been processed or booking state changed.'
                });
            }

            responseMessage = `Booking cancelled and simulated refund completed (${refundId}).`;
        }

        const eventId = booking.event?._id || booking.event;
        if (eventId) {
            await Event.findByIdAndUpdate(eventId, {
                $inc: { availableTickets: booking.tickets }
            });
        }

        const attendee = await User.findById(req.user).select('name email');
        if (req.app) registerEventListeners(req.app);
        eventBus.emit('booking:cancelled', {
            app: req.app,
            booking,
            eventDoc: booking.event,
            attendee,
            userId: req.user,
            isPaidBooking
        });

        return res.status(200).json({
            message: responseMessage,
            booking: sanitizeBookingForResponse(booking)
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
    confirmPayment,
    markPaymentFailed,
    getPaymentStatus,
    releaseExpiredPendingBookings,
    getMyBookings,
    cancelBooking,
    getEventAttendees,
    getBookingTicket,
    verifyTicket
};