const Event = require('../models/event');

// Get all events
const getEvents = async (req, res) => {
    try {
        const events = await Event.find()
            .populate('organizer', 'name email');

        res.status(200).json(events);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Get single event
const getEventById = async (req, res) => {
    try {
        const event = await Event.findById(req.params.id)
            .populate('organizer', 'name email');

        if (!event) {
            return res.status(404).json({
                message: 'Event not found'
            });
        }

        res.status(200).json(event);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Create event
const createEvent = async (req, res) => {
    try {
        const event = await Event.create({
            ...req.body,
            organizer: req.user
        });

        res.status(201).json({
            message: 'Event created successfully',
            event
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Update event
const updateEvent = async (req, res) => {
    try {
        const event = await Event.findOneAndUpdate(
            {
                _id: req.params.id,
                organizer: req.user
            },
            { $set: req.body },
            { new: true, runValidators: true }
        );

        if (!event) {
            return res.status(404).json({
                message: 'Event not found or unauthorized'
            });
        }

        res.status(200).json({
            message: 'Event updated successfully',
            event
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Delete event
const deleteEvent = async (req, res) => {
    try {
        const event = await Event.findOneAndDelete({
            _id: req.params.id,
            organizer: req.user
        });

        if (!event) {
            return res.status(404).json({
                message: 'Event not found or unauthorized'
            });
        }

        res.status(200).json({
            message: 'Event deleted successfully'
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getEvents,
    getEventById,
    createEvent,
    updateEvent,
    deleteEvent
};