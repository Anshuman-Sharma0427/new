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
            enum: [
                'not_required',
                'pending',
                'paid',
                'failed',
                'refund_pending',
                'refunded',
                'refund_failed'
            ],
            default: 'not_required'
        },
        paymentProvider: {
            type: String,
            enum: ['none', 'razorpay'],
            default: 'none'
        },
        razorpayOrderId: {
            type: String,
            unique: true,
            sparse: true
        },
        razorpayPaymentId: {
            type: String,
            sparse: true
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
            enum: ['none', 'pending', 'processed', 'failed'],
            default: 'none'
        },
        refundAmountPaise: {
            type: Number,
            default: 0,
            min: 0
        },
        refundedAt: {
            type: Date
        },
        refundFailureReason: {
            type: String,
            default: ''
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