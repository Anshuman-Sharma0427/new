import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    CalendarDays,
    MapPin,
    Ticket,
    QrCode,
    XCircle,
    ExternalLink,
    CreditCard
} from 'lucide-react';
import {
    formatCurrency,
    formatEventDate,
    getEventImage,
    isUpcomingEvent
} from '../utils/eventImages';

function formatBookingStatus(status) {
    if (status === 'confirmed') return 'Booking Confirmed';
    if (status === 'pending') return 'Awaiting Payment';
    if (status === 'failed') return 'Payment Failed';
    if (status === 'cancelled') return 'Booking Cancelled';
    return status || 'Unknown';
}

function formatPaymentStatus(booking) {
    const ps = booking?.paymentStatus;
    if (ps === 'not_required' || (!ps && Number(booking?.totalAmount || 0) === 0)) {
        return { label: 'Free (Not Required)', tone: 'free' };
    }
    if (ps === 'paid') return { label: 'Payment Successful (Demo)', tone: 'paid' };
    if (ps === 'pending') return { label: 'Awaiting Payment (Demo)', tone: 'pending' };
    if (ps === 'failed') return { label: 'Payment Failed (Demo)', tone: 'failed' };
    if (ps === 'refunded') return { label: 'Refund Completed (Simulated)', tone: 'refunded' };
    return { label: 'Payment Successful (Demo)', tone: 'paid' };
}

function formatPaymentMethodLabel(method) {
    if (method === 'demo_card') return 'Demo Card';
    if (method === 'demo_upi') return 'Demo UPI';
    return null;
}

function TicketCard({ booking, onRequestCancel }) {
    const [imgError, setImgError] = useState(false);
    const event = booking.event || {};
    const imageSrc = getEventImage(event);
    const isConfirmed = booking.status === 'confirmed';
    const isUpcoming = isUpcomingEvent(event.date);
    const canCancel = isConfirmed && isUpcoming;
    const qrSource = isConfirmed ? booking.qrCode || booking.ticketQr || null : null;
    const paymentBadge = formatPaymentStatus(booking);
    const amountValue = Number(booking.totalAmount || 0);
    const methodLabel = formatPaymentMethodLabel(booking.paymentMethod);

    return (
        <article className={`eh-ticket-card ${booking.status}`}>
            <div className="eh-ticket-media">
                {!imgError ? (
                    <img
                        src={imageSrc}
                        alt={event.title || 'Event image'}
                        referrerPolicy="no-referrer"
                        onError={() => setImgError(true)}
                    />
                ) : (
                    <div className="eh-img-fallback" aria-hidden="true">
                        <Ticket size={30} />
                    </div>
                )}
                <div className="eh-event-scrim" aria-hidden="true" />
                {event.category && (
                    <span className="eh-event-media-cat">{event.category}</span>
                )}
            </div>

            <div className="eh-ticket-body">
                <div className="eh-ticket-header">
                    <div>
                        <div className="eh-ticket-meta-line">
                            <span>Booked {formatEventDate(booking.createdAt)}</span>
                            <span aria-hidden="true">·</span>
                            <span className={`eh-status-text ${booking.status}`}>
                                {formatBookingStatus(booking.status)}
                            </span>
                        </div>
                        <h3>
                            {event._id ? (
                                <Link to={`/events/${event._id}`}>
                                    {event.title || 'Event unavailable'}
                                </Link>
                            ) : (
                                event.title || 'Event unavailable'
                            )}
                        </h3>
                    </div>

                    {event._id && (
                        <Link
                            to={`/events/${event._id}`}
                            className="eh-icon-link"
                            aria-label={`View ${event.title || 'event'} details`}
                        >
                            <ExternalLink size={16} />
                        </Link>
                    )}
                </div>

                <div className="eh-ticket-details-grid">
                    <div>
                        <small>Event Date</small>
                        <span>
                            <CalendarDays size={14} aria-hidden="true" />
                            {formatEventDate(event.date)}
                            {event.time ? ` · ${event.time}` : ''}
                        </span>
                    </div>
                    <div>
                        <small>Venue</small>
                        <span>
                            <MapPin size={14} aria-hidden="true" />
                            {event.venue || 'Venue unavailable'}
                        </span>
                    </div>
                    <div>
                        <small>Tickets</small>
                        <span className="eh-tabular">
                            <Ticket size={14} aria-hidden="true" />
                            {booking.tickets} {booking.tickets === 1 ? 'Pass' : 'Passes'}
                        </span>
                    </div>
                    <div>
                        <small>Amount Paid</small>
                        <span className="eh-tabular eh-ticket-amount">
                            {amountValue === 0 ? 'Free (₹0)' : formatCurrency(amountValue)}
                        </span>
                    </div>
                    <div>
                        <small>Payment Status</small>
                        <span className={`eh-payment-badge ${paymentBadge.tone}`}>
                            <CreditCard size={13} aria-hidden="true" />
                            {paymentBadge.label}
                        </span>
                    </div>
                    {methodLabel && (
                        <div>
                            <small>Payment Method</small>
                            <span>{methodLabel}</span>
                        </div>
                    )}
                    {booking.paymentReference && (
                        <div>
                            <small>Demo Payment Ref</small>
                            <code className="eh-mono eh-refund-id">
                                {booking.paymentReference}
                            </code>
                        </div>
                    )}
                    {booking.refundId && (
                        <div>
                            <small>Simulated Refund Ref</small>
                            <code className="eh-mono eh-refund-id">{booking.refundId}</code>
                        </div>
                    )}
                </div>

                {booking.paymentFailureReason && !isConfirmed && (
                    <p className="eh-ticket-failure-note">{booking.paymentFailureReason}</p>
                )}

                <div className="eh-ticket-stub">
                    <div className="eh-ticket-code-box">
                        <small>Booking Reference</small>
                        <code className="eh-mono">
                            {isConfirmed && booking.ticketCode
                                ? booking.ticketCode
                                : booking.status === 'cancelled'
                                  ? booking.ticketCode || 'Cancelled'
                                  : booking.status === 'failed'
                                    ? 'Not issued (payment failed)'
                                    : 'Not issued (awaiting payment)'}
                        </code>
                    </div>

                    <div className="eh-qr-slot">
                        {isConfirmed && qrSource ? (
                            <img
                                src={qrSource}
                                alt={`QR ticket for ${event.title || 'booking'}`}
                                className="eh-qr-img"
                            />
                        ) : (
                            <div
                                className="eh-qr-placeholder"
                                title="QR pass is generated only for confirmed bookings"
                            >
                                <QrCode size={24} aria-hidden="true" />
                                <span>{isConfirmed ? 'QR loading' : 'No entry QR'}</span>
                            </div>
                        )}
                    </div>
                </div>

                {canCancel && (
                    <div className="eh-ticket-actions">
                        <button
                            type="button"
                            className="eh-btn eh-btn-danger-soft eh-btn-block"
                            onClick={() => onRequestCancel(booking)}
                        >
                            <XCircle size={16} aria-hidden="true" />
                            <span>
                                {booking.paymentStatus === 'paid' && amountValue > 0
                                    ? 'Cancel Booking & Simulate Refund'
                                    : 'Cancel Booking'}
                            </span>
                        </button>
                    </div>
                )}
            </div>
        </article>
    );
}

export default TicketCard;
