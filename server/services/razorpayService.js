const crypto = require('crypto');
const Razorpay = require('razorpay');
const {
    validatePaymentVerification,
    validateWebhookSignature
} = require('razorpay/dist/utils/razorpay-utils');

let cachedClient = null;
let cachedKeyId = '';
let cachedKeySecret = '';

function getRazorpayCredentials() {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
    return { keyId, keySecret, webhookSecret };
}

function isRazorpayConfigured() {
    const { keyId, keySecret } = getRazorpayCredentials();
    return Boolean(keyId && keySecret);
}

function isWebhookConfigured() {
    const { webhookSecret } = getRazorpayCredentials();
    return Boolean(webhookSecret);
}

function getRazorpayKeyId() {
    return getRazorpayCredentials().keyId;
}

function getRazorpayClient() {
    const { keyId, keySecret } = getRazorpayCredentials();
    if (!keyId || !keySecret) {
        const err = new Error(
            'Razorpay payment gateway is not configured on the server.'
        );
        err.statusCode = 503;
        throw err;
    }

    if (!cachedClient || cachedKeyId !== keyId || cachedKeySecret !== keySecret) {
        cachedClient = new Razorpay({
            key_id: keyId,
            key_secret: keySecret
        });
        cachedKeyId = keyId;
        cachedKeySecret = keySecret;
    }

    return cachedClient;
}

function timingSafeHexEqual(hexA, hexB) {
    if (typeof hexA !== 'string' || typeof hexB !== 'string') return false;
    const bufA = Buffer.from(hexA.trim(), 'utf8');
    const bufB = Buffer.from(hexB.trim(), 'utf8');
    if (bufA.length === 0 || bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

async function createOrder({ amountPaise, currency = 'INR', receipt, notes = {} }) {
    const client = getRazorpayClient();
    return client.orders.create({
        amount: amountPaise,
        currency,
        receipt,
        payment_capture: 1,
        notes
    });
}

async function fetchPayment(paymentId) {
    const client = getRazorpayClient();
    return client.payments.fetch(paymentId);
}

async function fetchOrderPayments(orderId) {
    const client = getRazorpayClient();
    return client.orders.fetchPayments(orderId);
}

async function createRefund({ paymentId, amountPaise, notes = {} }) {
    const client = getRazorpayClient();
    return client.payments.refund(paymentId, {
        amount: amountPaise,
        speed: 'normal',
        notes
    });
}

function verifyPaymentSignature({ orderId, paymentId, signature }) {
    const { keySecret } = getRazorpayCredentials();
    if (!keySecret) {
        const err = new Error('Razorpay payment verification is not configured.');
        err.statusCode = 503;
        throw err;
    }

    if (
        typeof orderId !== 'string' ||
        !orderId.trim() ||
        typeof paymentId !== 'string' ||
        !paymentId.trim() ||
        typeof signature !== 'string' ||
        !signature.trim()
    ) {
        return false;
    }

    const sdkValid = validatePaymentVerification(
        { order_id: orderId.trim(), payment_id: paymentId.trim() },
        signature.trim(),
        keySecret
    );

    if (!sdkValid) return false;

    const expectedHex = crypto
        .createHmac('sha256', keySecret)
        .update(`${orderId.trim()}|${paymentId.trim()}`)
        .digest('hex');

    return timingSafeHexEqual(expectedHex, signature);
}

function verifyWebhookSignature({ rawBody, signature }) {
    const { webhookSecret } = getRazorpayCredentials();
    if (!webhookSecret) {
        const err = new Error('Razorpay webhook secret is not configured.');
        err.statusCode = 503;
        throw err;
    }

    if (!rawBody || typeof signature !== 'string' || !signature.trim()) {
        return false;
    }

    const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
    const sdkValid = validateWebhookSignature(bodyStr, signature.trim(), webhookSecret);
    if (!sdkValid) return false;

    const expectedHex = crypto
        .createHmac('sha256', webhookSecret)
        .update(bodyStr)
        .digest('hex');

    return timingSafeHexEqual(expectedHex, signature);
}

module.exports = {
    isRazorpayConfigured,
    isWebhookConfigured,
    getRazorpayKeyId,
    createOrder,
    fetchPayment,
    fetchOrderPayments,
    createRefund,
    verifyPaymentSignature,
    verifyWebhookSignature
};
