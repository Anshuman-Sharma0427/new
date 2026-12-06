const express = require('express');
const router = express.Router();

const { getProfile, updateUserRole } = require('../controllers/userController');
const protect = require('../middleware/authMiddleware');
const authorizeRoles = require('../middleware/roleMiddleware');

// Get logged-in user's profile
router.get('/profile', protect, getProfile);

// Organizer-controlled user role management
router.patch('/:id/role', protect, authorizeRoles('organizer'), updateUserRole);

module.exports = router;