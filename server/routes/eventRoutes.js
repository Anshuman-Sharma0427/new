const express = require('express');
const router = express.Router();

const {
    getEvents,
    getEventById,
    createEvent,
    updateEvent,
    deleteEvent,
    getOrganizerStats
} = require('../controllers/eventController');

const protect = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

// Organizer dashboard statistics (must precede /:id)
router.get('/organizer/stats', protect, authorizeRoles('organizer'), getOrganizerStats);

// Public event discovery routes
router.get('/', getEvents);
router.get('/:id', getEventById);

// Organizer-only CRUD routes
router.post('/', protect, authorizeRoles('organizer'), createEvent);
router.put('/:id', protect, authorizeRoles('organizer'), updateEvent);
router.delete('/:id', protect, authorizeRoles('organizer'), deleteEvent);

module.exports = router;