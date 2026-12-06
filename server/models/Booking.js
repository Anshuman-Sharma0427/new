const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        },
        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Event',
            required: true
        },
        tickets: {
            type: Number,
            required: true,
            min: 1
        },
        totalAmount: {
            type: Number,
            required: true,
            min: 0
        },
        amountPaise: {
            type: Number,
            default: 0,
            min: 0
        },
        currency: {
            type: String,
            default: 'INR',
            trim: true
        },
        status: {
            type: String,
            enum: ['pending', 'confirmed', 'failed', 'cancelled'],
            default: 'confirmed'
        },
        paymentStatus: {
            type: String,
            enum: ['not_required', 'pending', 'paid', 'failed', 'refunded'],
            default: 'not_required'
        },
        paymentProvider: {
            type: String,
            enum: ['none', 'demo_gateway'],
            default: 'none'
        },
        paymentMethod: {
            type: String,
            enum: ['none', 'demo_card', 'demo_upi'],
            default: 'none'
        },
        paymentSessionId: {
            type: String,
            unique: true,
            sparse: true
        },
        paymentReference: {
            type: String,
            default: ''
        },
        isSimulatedPayment: {
            type: Boolean,
            default: false
        },
        paidAt: {
            type: Date
        },
        paymentExpiresAt: {
            type: Date
        },
        paymentFailureReason: {
            type: String,
            default: ''
        },
        cancelledAt: {
            type: Date
        },
        refundId: {
            type: String,
            default: ''
        },
        refundStatus: {
            type: String,
            enum: ['none', 'processed'],
            default: 'none'
        },
        isSimulatedRefund: {
            type: Boolean,
            default: false
        },
        refundAmountPaise: {
            type: Number,
            default: 0,
            min: 0
        },
        refundedAt: {
            type: Date
        },
        inventoryRestored: {
            type: Boolean,
            default: false
        },
        ticketCode: {
            type: String,
            unique: true,
            sparse: true
        },
        qrCode: {
            type: String,
            default: ''
        }
    },
    { timestamps: true }
);

bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ event: 1, status: 1 });
bookingSchema.index({ status: 1, paymentExpiresAt: 1 });

module.exports = mongoose.model('Booking', bookingSchema);