const mongoose = require('mongoose');
const User = require('../models/User');

// Get logged-in user's profile
const getProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user).select('-password');

        if (!user) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        return res.status(200).json(user);
    } catch (error) {
        return next(error);
    }
};

// Organizer-only: promote or update a user's role
const updateUserRole = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { role } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: 'Invalid user ID format'
            });
        }

        if (role !== 'user' && role !== 'organizer') {
            return res.status(400).json({
                message: 'Role must be either "user" or "organizer".'
            });
        }

        if (id.toString() === req.user.toString() && role !== 'organizer') {
            return res.status(400).json({
                message: 'You cannot demote your own active organizer session.'
            });
        }

        const updated = await User.findByIdAndUpdate(
            id,
            { $set: { role } },
            { new: true, runValidators: true }
        ).select('-password');

        if (!updated) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        return res.status(200).json({
            message: `User role updated to ${updated.role}`,
            user: updated
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = { getProfile, updateUserRole };