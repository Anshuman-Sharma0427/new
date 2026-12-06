const { EventEmitter } = require('events');
const { emitToUser } = require('../sockets/socket');
const {
    sendBookingConfirmationEmail,
    sendBookingCancellationEmail
} = require('../services/emailService');

class EventHubBus extends EventEmitter {}

const eventBus = new EventHubBus();
let registeredApp = null;
let listenersBound = false;

function registerEventListeners(app) {
    registeredApp = app || registeredApp;
    if (listenersBound) return;
    listenersBound = true;

    eventBus.on('booking:confirmed', ({ app: eventApp, booking, eventDoc, attendee, userId }) => {
        const targetApp = eventApp || registeredApp;
        const eventTitle = eventDoc?.title || 'Event';
        const eventId = eventDoc?._id || booking?.event;

        if (targetApp) {
            emitToUser(targetApp, userId, 'bookingConfirmed', {
                title: 'Booking Confirmed',
                message: `Reserved ${booking.tickets} ticket(s) for "${eventTitle}". Code: ${booking.ticketCode}`,
                bookingId: booking._id,
                eventId,
                ticketCode: booking.ticketCode
            });

            if (eventDoc?.organizer && eventDoc.organizer.toString() !== userId.toString()) {
                emitToUser(targetApp, eventDoc.organizer, 'newBooking', {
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
    });

    eventBus.on('booking:cancelled', ({ app: eventApp, booking, eventDoc, attendee, userId, isPaidBooking }) => {
        const targetApp = eventApp || registeredApp;
        const eventTitle = eventDoc?.title || 'Event';
        const eventId = eventDoc?._id || booking?.event;

        if (targetApp) {
            emitToUser(targetApp, userId, 'notification', {
                title: 'Booking Cancelled',
                message: isPaidBooking
                    ? `Your ${booking.tickets} ticket(s) for "${eventTitle}" were cancelled. Simulated refund completed (${booking.refundId}).`
                    : `Your ${booking.tickets} ticket(s) for "${eventTitle}" were cancelled.`,
                bookingId: booking._id,
                eventId
            });

            const organizerId = eventDoc?.organizer;
            if (organizerId && organizerId.toString() !== userId.toString()) {
                emitToUser(targetApp, organizerId, 'notification', {
                    title: 'Booking Cancelled',
                    message: `${attendee?.name || 'An attendee'} cancelled ${booking.tickets} ticket(s) for "${eventTitle}".`,
                    bookingId: booking._id,
                    eventId
                });
            }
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
    });

    eventBus.on('event:updated', ({ app: eventApp, eventDoc, attendeeIds }) => {
        const targetApp = eventApp || registeredApp;
        if (!targetApp || !Array.isArray(attendeeIds)) return;

        for (const attendeeId of attendeeIds) {
            emitToUser(targetApp, attendeeId, 'eventUpdated', {
                title: 'Event Updated',
                message: `"${eventDoc.title}" details have been updated by the organizer.`,
                eventId: eventDoc._id
            });
        }
    });

    eventBus.on('event:deleted', ({ app: eventApp, eventDoc, attendeeIds }) => {
        const targetApp = eventApp || registeredApp;
        if (!targetApp || !Array.isArray(attendeeIds)) return;

        for (const attendeeId of attendeeIds) {
            emitToUser(targetApp, attendeeId, 'eventUpdated', {
                title: 'Event Cancelled',
                message: `"${eventDoc.title}" has been removed by the organizer.`,
                eventId: eventDoc._id
            });
        }
    });
}

module.exports = {
    eventBus,
    registerEventListeners
};
