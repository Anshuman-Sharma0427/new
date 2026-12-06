const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        password: {
            type: String,
            required: function requireLocalPassword() {
                return this.authProvider !== 'github';
            },
            default: ''
        },
        authProvider: {
            type: String,
            enum: ['local', 'github'],
            default: 'local'
        },
        githubId: {
            type: String,
            unique: true,
            sparse: true
        },
        githubUsername: {
            type: String,
            trim: true,
            default: ''
        },
        role: {
            type: String,
            enum: ['user', 'organizer'],
            default: 'user'
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);