const QRCode = require('qrcode');

const generateTicket = async (ticketData) => {
    try {
        const payload =
            typeof ticketData === 'string'
                ? ticketData
                : JSON.stringify({
                      ticketCode: ticketData.ticketCode,
                      bookingId: ticketData.bookingId ? String(ticketData.bookingId) : undefined,
                      eventId: ticketData.eventId ? String(ticketData.eventId) : undefined
                  });

        const qrCode = await QRCode.toDataURL(payload, {
            errorCorrectionLevel: 'M',
            margin: 2,
            width: 240
        });
        return qrCode;
    } catch {
        throw new Error('Failed to generate ticket QR code');
    }
};

module.exports = generateTicket;