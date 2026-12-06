const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160
        },
        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 5000
        },
        category: {
            type: String,
            required: true,
            trim: true
        },
        date: {
            type: Date,
            required: true
        },
        time: {
            type: String,
            required: true,
            trim: true
        },
        venue: {
            type: String,
            required: true,
            trim: true,
            maxlength: 240
        },
        price: {
            type: Number,
            required: true,
            min: 0
        },
        totalTickets: {
            type: Number,
            required: true,
            min: 1
        },
        availableTickets: {
            type: Number,
            required: true,
            min: 0
        },
        image: {
            type: String,
            trim: true,
            default: ''
        },
        organizer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        }
    },
    { timestamps: true }
);

eventSchema.index({ date: 1 });
eventSchema.index({ category: 1 });
eventSchema.index({ organizer: 1 });

module.exports = mongoose.model('Event', eventSchema);