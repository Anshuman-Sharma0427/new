const nodemailer = require('nodemailer');

let cachedTransporter = null;

function isEmailConfigured() {
    return Boolean(process.env.EMAIL_USER?.trim() && process.env.EMAIL_PASS?.trim());
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getTransporter() {
    if (!isEmailConfigured()) return null;
    if (!cachedTransporter) {
        cachedTransporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER.trim(),
                pass: process.env.EMAIL_PASS.trim()
            }
        });
    }
    return cachedTransporter;
}

const sendEmail = async (to, subject, message) => {
    if (!isEmailConfigured()) {
        return { sent: false, skipped: true };
    }

    if (!to || typeof to !== 'string') {
        return { sent: false, skipped: true };
    }

    try {
        const transporter = getTransporter();
        if (!transporter) return { sent: false, skipped: true };

        await transporter.sendMail({
            from: process.env.EMAIL_USER.trim(),
            to: to.trim(),
            subject,
            html: message
        });

        return { sent: true };
    } catch (error) {
        console.warn('[EventHub] Optional email delivery skipped:', error.message);
        return { sent: false };
    }
};

const sendWelcomeEmail = async ({ to, name }) => {
    const safeName = escapeHtml(name || 'there');
    return sendEmail(
        to,
        'Welcome to EventHub',
        `<p>Hi ${safeName},</p><p>Your EventHub account is ready. Explore upcoming events and book tickets anytime.</p>`
    );
};

const sendBookingConfirmationEmail = async ({ to, name, eventTitle, tickets, ticketCode, totalAmount }) => {
    const safeName = escapeHtml(name || 'Attendee');
    const safeTitle = escapeHtml(eventTitle || 'Event');
    const safeCode = escapeHtml(ticketCode);
    return sendEmail(
        to,
        `Ticket Confirmed: ${safeTitle}`,
        `<p>Hi ${safeName},</p>
         <p>Your booking for <strong>${safeTitle}</strong> is confirmed.</p>
         <ul>
           <li>Tickets: ${Number(tickets)}</li>
           <li>Total Paid: ₹${Number(totalAmount)}</li>
           <li>Ticket Code: <code>${safeCode}</code></li>
         </ul>
         <p>Show your QR ticket in My Bookings at the venue entrance.</p>`
    );
};

const sendBookingCancellationEmail = async ({ to, name, eventTitle, tickets, ticketCode }) => {
    const safeName = escapeHtml(name || 'Attendee');
    const safeTitle = escapeHtml(eventTitle || 'Event');
    const safeCode = escapeHtml(ticketCode);
    return sendEmail(
        to,
        `Booking Cancelled: ${safeTitle}`,
        `<p>Hi ${safeName},</p>
         <p>Your booking (${Number(tickets)} ticket(s), code <code>${safeCode}</code>) for <strong>${safeTitle}</strong> has been cancelled.</p>`
    );
};

module.exports = sendEmail;
module.exports.isEmailConfigured = isEmailConfigured;
module.exports.sendWelcomeEmail = sendWelcomeEmail;
module.exports.sendBookingConfirmationEmail = sendBookingConfirmationEmail;
module.exports.sendBookingCancellationEmail = sendBookingCancellationEmail;