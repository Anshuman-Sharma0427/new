const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret } = require('../config/env');
const { sendWelcomeEmail } = require('../services/emailService');

function isSafeString(value) {
    return typeof value === 'string';
}

function timingSafeCompare(a, b) {
    const bufA = Buffer.from(String(a));
    const bufB = Buffer.from(String(b));
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

// User Signup
const signup = async (req, res, next) => {
    try {
        const { name, email, password, role, organizerCode } = req.body || {};

        if (!isSafeString(name) || name.trim().length < 2 || name.trim().length > 100) {
            return res.status(400).json({
                message: 'Please enter a valid full name (2–100 characters).'
            });
        }

        if (!isSafeString(email)) {
            return res.status(400).json({
                message: 'Please enter a valid email address.'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                message: 'Please enter a valid email address.'
            });
        }

        if (!isSafeString(password) || password.length < 6 || password.length > 128) {
            return res.status(400).json({
                message: 'Password must be between 6 and 128 characters long.'
            });
        }

        // Prevent privilege escalation: users cannot self-assign organizer or arbitrary roles
        let assignedRole = 'user';
        if (role !== undefined && role !== null && role !== '' && role !== 'user') {
            if (!isSafeString(role) || role !== 'organizer') {
                return res.status(403).json({
                    message: 'Invalid role requested. Public registration is restricted to attendee accounts.'
                });
            }

            const configuredInvite = process.env.ORGANIZER_INVITE_CODE?.trim();
            if (
                !configuredInvite ||
                !isSafeString(organizerCode) ||
                !timingSafeCompare(organizerCode.trim(), configuredInvite)
            ) {
                return res.status(403).json({
                    message:
                        'Organizer registration requires a valid organizer invite code. Please register as an attendee or contact an administrator.'
                });
            }

            assignedRole = 'organizer';
        }

        const existingUser = await User.findOne({ email: { $eq: normalizedEmail } });
        if (existingUser) {
            return res.status(400).json({
                message: 'Email already registered'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role: assignedRole
        });

        void sendWelcomeEmail({ to: user.email, name: user.name });

        return res.status(201).json({
            message: 'Registration successful',
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        return next(error);
    }
};

// User Login
const login = async (req, res, next) => {
    try {
        const { email, password } = req.body || {};

        if (!isSafeString(email) || !isSafeString(password) || !password) {
            return res.status(400).json({
                message: 'Email and password are required.'
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                message: 'Please enter a valid email address.'
            });
        }

        const user = await User.findOne({ email: { $eq: normalizedEmail } });
        if (!user) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        const token = jwt.sign(
            { id: user._id, role: user.role },
            getJwtSecret(),
            { expiresIn: '7d' }
        );

        return res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = { signup, login };