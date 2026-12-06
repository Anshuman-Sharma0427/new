const mongoose = require('mongoose');
const Event = require('../models/Event');
const Booking = require('../models/Booking');
const { escapeRegex, isValidHttpUrl } = require('../config/env');
const { emitToUser } = require('../sockets/socket');

function parseEventPayload(body, { isUpdate = false } = {}) {
    const errors = [];
    const cleaned = {};

    if (!isUpdate || body.title !== undefined) {
        if (typeof body.title !== 'string' || body.title.trim().length < 2) {
            errors.push('Event title must be at least 2 characters.');
        } else {
            cleaned.title = body.title.trim();
        }
    }

    if (!isUpdate || body.description !== undefined) {
        if (typeof body.description !== 'string' || body.description.trim().length < 5) {
            errors.push('Event description must be at least 5 characters.');
        } else {
            cleaned.description = body.description.trim();
        }
    }

    if (!isUpdate || body.category !== undefined) {
        if (typeof body.category !== 'string' || !body.category.trim()) {
            errors.push('Event category is required.');
        } else {
            cleaned.category = body.category.trim();
        }
    }

    if (!isUpdate || body.date !== undefined) {
        const parsedDate = new Date(body.date);
        if (!body.date || Number.isNaN(parsedDate.getTime())) {
            errors.push('Please provide a valid event date.');
        } else {
            cleaned.date = parsedDate;
        }
    }

    if (!isUpdate || body.time !== undefined) {
        if (typeof body.time !== 'string' || !body.time.trim()) {
            errors.push('Event start time is required.');
        } else {
            cleaned.time = body.time.trim();
        }
    }

    if (!isUpdate || body.venue !== undefined) {
        if (typeof body.venue !== 'string' || body.venue.trim().length < 2) {
            errors.push('Event venue is required.');
        } else {
            cleaned.venue = body.venue.trim();
        }
    }

    if (!isUpdate || body.price !== undefined) {
        const priceNum = Number(body.price);
        if (!Number.isFinite(priceNum) || priceNum < 0) {
            errors.push('Ticket price must be zero or greater.');
        } else {
            cleaned.price = priceNum;
        }
    }

    if (!isUpdate || body.totalTickets !== undefined) {
        const totalNum = Number(body.totalTickets);
        if (!Number.isInteger(totalNum) || totalNum < 1) {
            errors.push('Total tickets must be a whole number of at least 1.');
        } else {
            cleaned.totalTickets = totalNum;
        }
    }

    if (body.image !== undefined) {
        if (typeof body.image !== 'string') {
            errors.push('Image must be a valid URL string.');
        } else if (body.image.trim() === '') {
            cleaned.image = '';
        } else if (!isValidHttpUrl(body.image)) {
            errors.push('Image URL must start with http://, https://, or /.');
        } else {
            cleaned.image = body.image.trim();
        }
    }

    return { cleaned, errors };
}

// Get all events with optional search & filter query parameters
const getEvents = async (req, res, next) => {
    try {
        const {
            q,
            search,
            category,
            date,
            dateFilter,
            startDate,
            endDate,
            minPrice,
            maxPrice,
            availableOnly,
            organizer,
            sort
        } = req.query;

        const filter = {};

        const searchTerm = typeof q === 'string' ? q : typeof search === 'string' ? search : '';
        if (searchTerm.trim()) {
            const regex = new RegExp(escapeRegex(searchTerm.trim()), 'i');
            filter.$or = [
                { title: regex },
                { description: regex },
                { venue: regex },
                { category: regex }
            ];
        }

        if (typeof category === 'string' && category.trim() && category.trim().toLowerCase() !== 'all') {
            filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
        }

        if (typeof organizer === 'string' && mongoose.Types.ObjectId.isValid(organizer)) {
            filter.organizer = organizer;
        }

        if (availableOnly === 'true') {
            filter.availableTickets = { $gt: 0 };
        }

        const priceQuery = {};
        if (minPrice !== undefined && minPrice !== '') {
            const minNum = Number(minPrice);
            if (Number.isFinite(minNum) && minNum >= 0) priceQuery.$gte = minNum;
        }
        if (maxPrice !== undefined && maxPrice !== '') {
            const maxNum = Number(maxPrice);
            if (Number.isFinite(maxNum) && maxNum >= 0) priceQuery.$lte = maxNum;
        }
        if (Object.keys(priceQuery).length > 0) {
            filter.price = priceQuery;
        }

        const dateQuery = {};
        if (typeof date === 'string' && date.trim()) {
            const day = new Date(date.trim());
            if (!Number.isNaN(day.getTime())) {
                const startOfDay = new Date(day);
                startOfDay.setUTCHours(0, 0, 0, 0);
                const endOfDay = new Date(day);
                endOfDay.setUTCHours(23, 59, 59, 999);
                dateQuery.$gte = startOfDay;
                dateQuery.$lte = endOfDay;
            }
        } else if (dateFilter === 'upcoming') {
            const startOfToday = new Date();
            startOfToday.setUTCHours(0, 0, 0, 0);
            dateQuery.$gte = startOfToday;
        } else if (dateFilter === 'month') {
            const now = new Date();
            const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
            const endOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));
            dateQuery.$gte = startOfMonth;
            dateQuery.$lte = endOfMonth;
        } else {
            if (typeof startDate === 'string' && startDate.trim()) {
                const sd = new Date(startDate.trim());
                if (!Number.isNaN(sd.getTime())) dateQuery.$gte = sd;
            }
            if (typeof endDate === 'string' && endDate.trim()) {
                const ed = new Date(endDate.trim());
                if (!Number.isNaN(ed.getTime())) {
                    ed.setUTCHours(23, 59, 59, 999);
                    dateQuery.$lte = ed;
                }
            }
        }
        if (Object.keys(dateQuery).length > 0) {
            filter.date = dateQuery;
        }

        let sortOption = { date: 1, createdAt: -1 };
        if (sort === 'price-asc') sortOption = { price: 1 };
        else if (sort === 'price-desc') sortOption = { price: -1 };
        else if (sort === 'availability') sortOption = { availableTickets: -1 };
        else if (sort === 'newest') sortOption = { createdAt: -1 };

        const events = await Event.find(filter)
            .populate('organizer', 'name email')
            .sort(sortOption);

        return res.status(200).json(events);
    } catch (error) {
        return next(error);
    }
};

// Get single event
const getEventById = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid event ID format'
            });
        }

        const event = await Event.findById(req.params.id).populate('organizer', 'name email');

        if (!event) {
            return res.status(404).json({
                message: 'Event not found'
            });
        }

        return res.status(200).json(event);
    } catch (error) {
        return next(error);
    }
};

// Create event (organizer only)
const createEvent = async (req, res, next) => {
    try {
        const { cleaned, errors } = parseEventPayload(req.body || {}, { isUpdate: false });
        if (errors.length > 0) {
            return res.status(400).json({
                message: errors[0],
                errors
            });
        }

        const event = await Event.create({
            ...cleaned,
            availableTickets: cleaned.totalTickets,
            organizer: req.user
        });

        await event.populate('organizer', 'name email');

        return res.status(201).json({
            message: 'Event created successfully',
            event
        });
    } catch (error) {
        return next(error);
    }
};

// Update event (event owner only)
const updateEvent = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid event ID format'
            });
        }

        const existing = await Event.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({
                message: 'Event not found'
            });
        }

        if (existing.organizer.toString() !== req.user.toString()) {
            return res.status(403).json({
                message: 'You are not authorized to update this event'
            });
        }

        const { cleaned, errors } = parseEventPayload(req.body || {}, { isUpdate: true });
        if (errors.length > 0) {
            return res.status(400).json({
                message: errors[0],
                errors
            });
        }

        const soldTickets = Math.max(0, existing.totalTickets - existing.availableTickets);
        if (cleaned.totalTickets !== undefined) {
            if (cleaned.totalTickets < soldTickets) {
                return res.status(400).json({
                    message: `Total tickets cannot be less than ${soldTickets} already sold.`
                });
            }
            cleaned.availableTickets = cleaned.totalTickets - soldTickets;
        }

        Object.assign(existing, cleaned);
        await existing.save();
        await existing.populate('organizer', 'name email');

        // Notify users with confirmed bookings for this event
        const attendeeIds = await Booking.distinct('user', {
            event: existing._id,
            status: 'confirmed'
        });
        for (const attendeeId of attendeeIds) {
            emitToUser(req.app, attendeeId, 'eventUpdated', {
                title: 'Event Updated',
                message: `"${existing.title}" details have been updated by the organizer.`,
                eventId: existing._id
            });
        }

        return res.status(200).json({
            message: 'Event updated successfully',
            event: existing
        });
    } catch (error) {
        return next(error);
    }
};

// Delete event (event owner only)
const deleteEvent = async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: 'Invalid event ID format'
            });
        }

        const existing = await Event.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({
                message: 'Event not found'
            });
        }

        if (existing.organizer.toString() !== req.user.toString()) {
            return res.status(403).json({
                message: 'You are not authorized to delete this event'
            });
        }

        const attendeeIds = await Booking.distinct('user', {
            event: existing._id,
            status: 'confirmed'
        });

        await Event.deleteOne({ _id: existing._id });

        for (const attendeeId of attendeeIds) {
            emitToUser(req.app, attendeeId, 'eventUpdated', {
                title: 'Event Cancelled',
                message: `"${existing.title}" has been removed by the organizer.`,
                eventId: existing._id
            });
        }

        return res.status(200).json({
            message: 'Event deleted successfully'
        });
    } catch (error) {
        return next(error);
    }
};

// Organizer statistics and event-wise breakdown
const getOrganizerStats = async (req, res, next) => {
    try {
        const events = await Event.find({ organizer: req.user }).sort({ date: 1 });
        const eventIds = events.map((ev) => ev._id);

        const bookings = eventIds.length
            ? await Booking.find({ event: { $in: eventIds }, status: 'confirmed' })
            : [];

        const bookingStatsByEvent = new Map();
        for (const b of bookings) {
            const key = String(b.event);
            const prev = bookingStatsByEvent.get(key) || {
                confirmedBookings: 0,
                attendees: 0,
                revenue: 0
            };
            prev.confirmedBookings += 1;
            prev.attendees += Number(b.tickets || 0);
            prev.revenue += Number(b.totalAmount || 0);
            bookingStatsByEvent.set(key, prev);
        }

        let totalCapacity = 0;
        let totalAvailableTickets = 0;
        let totalTicketsSold = 0;
        let totalRevenue = 0;
        let totalBookings = 0;

        const eventBreakdown = events.map((ev) => {
            const key = String(ev._id);
            const agg = bookingStatsByEvent.get(key) || {
                confirmedBookings: 0,
                attendees: 0,
                revenue: 0
            };
            const soldFromInventory = Math.max(0, ev.totalTickets - ev.availableTickets);
            const revenue = agg.revenue || soldFromInventory * ev.price;

            totalCapacity += ev.totalTickets;
            totalAvailableTickets += ev.availableTickets;
            totalTicketsSold += soldFromInventory;
            totalRevenue += revenue;
            totalBookings += agg.confirmedBookings;

            return {
                _id: ev._id,
                title: ev.title,
                category: ev.category,
                date: ev.date,
                time: ev.time,
                venue: ev.venue,
                price: ev.price,
                totalTickets: ev.totalTickets,
                availableTickets: ev.availableTickets,
                ticketsSold: soldFromInventory,
                confirmedBookings: agg.confirmedBookings,
                revenue
            };
        });

        return res.status(200).json({
            totalEvents: events.length,
            totalBookings,
            totalAttendees: totalTicketsSold,
            totalAvailableTickets,
            totalCapacity,
            totalRevenue,
            events: eventBreakdown
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    getEvents,
    getEventById,
    createEvent,
    updateEvent,
    deleteEvent,
    getOrganizerStats
};