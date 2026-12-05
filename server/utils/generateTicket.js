const QRCode = require('qrcode');

const generateTicket = async (ticketCode) => {
    try {
        const qrCode = await QRCode.toDataURL(ticketCode);
        return qrCode;
    } catch (error) {
        throw new Error('Failed to generate ticket QR code');
    }
};

module.exports = generateTicket;