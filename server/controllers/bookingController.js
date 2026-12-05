const Booking = require('../models/booking');
const Event = require('../models/event');
const crypto = require('crypto');

// Book tickets
const createBooking = async (req, res) => {
    try {
        const { eventId, tickets } = req.body;

        if (!Number.isInteger(tickets) || tickets < 1) {
            return res.status(400).json({
                message: 'Please enter a valid number of tickets'
            });
        }

        const event = await Event.findOneAndUpdate(
            {
                _id: eventId,
                availableTickets: { $gte: tickets }
            },
            {
                $inc: { availableTickets: -tickets }
            },
            { new: true }
        );

        if (!event) {
            return res.status(400).json({
                message: 'Event not found or insufficient tickets available'
            });
        }

        try {
            const booking = await Booking.create({
                user: req.user,
                event: event._id,
                tickets,
                totalAmount: event.price * tickets,
                ticketCode: crypto.randomUUID()
            });

            res.status(201).json({
                message: 'Tickets booked successfully',
                booking
            });
        } catch (error) {
            // Restore tickets if booking creation fails
            await Event.findByIdAndUpdate(event._id, {
                $inc: { availableTickets: tickets }
            });

            throw error;
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Get booking history
const getMyBookings = async (req, res) => {
    try {
        const bookings = await Booking.find({
            user: req.user
        }).populate('event');

        res.status(200).json(bookings);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Cancel booking
const cancelBooking = async (req, res) => {
    try {
        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                user: req.user,
                status: 'confirmed'
            },
            { status: 'cancelled' },
            { new: true }
        );

        if (!booking) {
            return res.status(404).json({
                message: 'Booking not found or already cancelled'
            });
        }

        await Event.findByIdAndUpdate(booking.event, {
            $inc: { availableTickets: booking.tickets }
        });

        res.status(200).json({
            message: 'Booking cancelled successfully',
            booking
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    createBooking,
    getMyBookings,
    cancelBooking
};