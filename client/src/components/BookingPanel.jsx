import { Link } from 'react-router-dom';
import {
    CheckCircle2,
    AlertCircle,
    Minus,
    Plus,
    Ticket,
    Lock,
    CreditCard,
    Loader2
} from 'lucide-react';
import { formatCurrency } from '../utils/eventImages';

function BookingPanel({
    event,
    user,
    tickets,
    onTicketsChange,
    onBook,
    bookingLoading,
    bookingStageLabel,
    confirmedBooking,
    successMessage,
    errorMessage
}) {
    const available = Number(event?.availableTickets ?? 0);
    const price = Number(event?.price ?? 0);
    const parsedTickets = Math.max(1, Number(tickets) || 1);
    const isSoldOut = available <= 0;
    const isValidQuantity = parsedTickets >= 1 && parsedTickets <= available;
    const isPaidEvent = price > 0;
    const subtotal = price * parsedTickets;

    const decrement = () => {
        if (parsedTickets > 1) {
            onTicketsChange(parsedTickets - 1);
        }
    };

    const increment = () => {
        if (parsedTickets < available) {
            onTicketsChange(parsedTickets + 1);
        }
    };

    return (
        <aside className="eh-booking-panel" aria-label="Ticket booking panel">
            <div className="eh-booking-head">
                <span className="eh-kicker">Reserve Your Spot</span>
                <p className="eh-booking-event-name">{event?.title}</p>
                <div className="eh-booking-price-row">
                    <span className="eh-booking-price eh-tabular">
                        {price === 0 ? 'Free' : formatCurrency(price)}
                    </span>
                    {price > 0 && <span className="eh-muted">per ticket (INR)</span>}
                </div>
            </div>

            <div className="eh-divider" />

            <div className="eh-qty-block">
                <div className="eh-qty-label-row">
                    <label htmlFor="eh-ticket-qty">Number of Tickets</label>
                    <span className="eh-muted eh-tabular">
                        {available.toLocaleString('en-IN')} available
                    </span>
                </div>

                <div className="eh-qty-stepper">
                    <button
                        type="button"
                        className="eh-qty-btn"
                        aria-label="Decrease ticket count"
                        disabled={isSoldOut || parsedTickets <= 1 || bookingLoading}
                        onClick={decrement}
                    >
                        <Minus size={16} />
                    </button>
                    <input
                        id="eh-ticket-qty"
                        type="number"
                        min={1}
                        max={Math.max(1, available)}
                        value={tickets}
                        disabled={isSoldOut || bookingLoading}
                        onChange={(e) => onTicketsChange(e.target.value)}
                    />
                    <button
                        type="button"
                        className="eh-qty-btn"
                        aria-label="Increase ticket count"
                        disabled={isSoldOut || parsedTickets >= available || bookingLoading}
                        onClick={increment}
                    >
                        <Plus size={16} />
                    </button>
                </div>
            </div>

            <div className="eh-booking-summary">
                <div className="eh-summary-row">
                    <span>Event</span>
                    <span className="eh-summary-event-val">{event?.title}</span>
                </div>
                <div className="eh-summary-row">
                    <span>Ticket Price</span>
                    <span className="eh-tabular">
                        {price === 0 ? 'Free (₹0)' : formatCurrency(price)}
                    </span>
                </div>
                <div className="eh-summary-row">
                    <span>
                        Subtotal ({parsedTickets} ×{' '}
                        {price === 0 ? 'Free Pass' : formatCurrency(price)})
                    </span>
                    <span className="eh-tabular">
                        {price === 0 ? '₹0' : formatCurrency(subtotal)}
                    </span>
                </div>
                <div className="eh-summary-total">
                    <span>Total Amount (INR)</span>
                    <strong className="eh-tabular">
                        {price === 0 ? 'Free (₹0)' : formatCurrency(subtotal)}
                    </strong>
                </div>
            </div>

            {isSoldOut ? (
                <div className="eh-sold-out-box" role="status">
                    Tickets Sold Out
                </div>
            ) : !user ? (
                <Link
                    to="/login"
                    state={{ from: `/events/${event._id}` }}
                    className="eh-btn eh-btn-primary eh-btn-block"
                >
                    <Lock size={16} aria-hidden="true" />
                    <span>Login to Book Tickets</span>
                </Link>
            ) : (
                <button
                    type="button"
                    className="eh-btn eh-btn-primary eh-btn-block"
                    disabled={bookingLoading || !isValidQuantity}
                    onClick={onBook}
                >
                    {bookingLoading ? (
                        <Loader2 size={17} className="eh-spin" aria-hidden="true" />
                    ) : isPaidEvent ? (
                        <CreditCard size={17} aria-hidden="true" />
                    ) : (
                        <Ticket size={17} aria-hidden="true" />
                    )}
                    <span>
                        {bookingLoading
                            ? bookingStageLabel || 'Processing...'
                            : isPaidEvent
                              ? 'Proceed to Demo Payment'
                              : 'Book Free Tickets'}
                    </span>
                </button>
            )}

            {successMessage && (
                <div className="eh-inline-alert success" role="status">
                    <CheckCircle2 size={17} aria-hidden="true" />
                    <div>
                        <p>{successMessage}</p>
                        {confirmedBooking?.status === 'confirmed' && (
                            <div className="eh-booking-qr-confirm">
                                {confirmedBooking.qrCode && (
                                    <img
                                        src={confirmedBooking.qrCode}
                                        alt="Confirmed booking QR ticket"
                                        className="eh-booking-qr-img"
                                    />
                                )}
                                <div className="eh-booking-qr-meta">
                                    <span>
                                        {confirmedBooking.isSimulatedPayment
                                            ? 'Payment Successful · Booking Confirmed'
                                            : 'Booking Confirmed'}
                                    </span>
                                    <code className="eh-mono">
                                        {confirmedBooking.ticketCode}
                                    </code>
                                    {confirmedBooking.paymentReference && (
                                        <small className="eh-mono">
                                            Demo Ref: {confirmedBooking.paymentReference}
                                        </small>
                                    )}
                                </div>
                            </div>
                        )}
                        <Link to="/my-bookings">View in My Bookings</Link>
                    </div>
                </div>
            )}

            {errorMessage && (
                <div className="eh-inline-alert error" role="alert">
                    <AlertCircle size={17} aria-hidden="true" />
                    <p>{errorMessage}</p>
                </div>
            )}

            <p className="eh-booking-footnote">
                {isPaidEvent
                    ? 'DEMO PAYMENT — No real money will be charged. QR ticket is issued after confirmation.'
                    : 'Free instant confirmation with a unique QR ticket code.'}
            </p>
        </aside>
    );
}

export default BookingPanel;
