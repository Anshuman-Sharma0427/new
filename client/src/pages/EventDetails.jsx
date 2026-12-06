import { useContext, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    CalendarDays,
    Clock,
    MapPin,
    Ticket,
    User
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import {
    createBooking,
    createPaymentOrder,
    fetchEventById,
    markPaymentFailed,
    verifyBookingPayment
} from '../services/api';
import { formatEventDate, getEventImage } from '../utils/eventImages';
import { loadRazorpayCheckoutScript } from '../utils/razorpay';
import BookingPanel from '../components/BookingPanel';
import LoadingSkeleton from '../components/LoadingSkeleton';
import ErrorMessage from '../components/ErrorMessage';

function EventDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useContext(AuthContext);

    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [imgError, setImgError] = useState(false);

    const [tickets, setTickets] = useState(1);
    const [bookingLoading, setBookingLoading] = useState(false);
    const [bookingStageLabel, setBookingStageLabel] = useState('');
    const [confirmedBooking, setConfirmedBooking] = useState(null);
    const [bookingSuccess, setBookingSuccess] = useState('');
    const [bookingError, setBookingError] = useState('');

    const loadEvent = async () => {
        setLoading(true);
        setLoadError('');
        try {
            const response = await fetchEventById(id);
            setEvent(response.data);
            setImgError(false);
        } catch (err) {
            setLoadError(
                err.response?.data?.message || 'Unable to load event details.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const response = await fetchEventById(id);
                if (active) {
                    setEvent(response.data);
                    setImgError(false);
                    setLoadError('');
                }
            } catch (err) {
                if (active) {
                    setLoadError(
                        err.response?.data?.message || 'Unable to load event details.'
                    );
                }
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => {
            active = false;
        };
    }, [id]);

    const handleTicketsChange = (value) => {
        setBookingError('');
        setBookingSuccess('');
        setConfirmedBooking(null);
        if (value === '') {
            setTickets('');
            return;
        }
        const num = Math.floor(Number(value));
        if (Number.isNaN(num)) return;
        setTickets(num);
    };

    const refreshEventAvailability = async () => {
        try {
            const refreshed = await fetchEventById(id);
            setEvent(refreshed.data);
        } catch {
            // Ignore silent refresh error
        }
    };

    const handleBooking = async () => {
        setBookingError('');
        setBookingSuccess('');
        setConfirmedBooking(null);

        if (!user) {
            navigate('/login', { state: { from: `/events/${id}` } });
            return;
        }

        const qty = Number(tickets);
        if (!Number.isInteger(qty) || qty < 1) {
            setBookingError('Please select at least 1 ticket.');
            return;
        }
        if (qty > Number(event.availableTickets)) {
            setBookingError(
                `Only ${event.availableTickets} tickets are currently available.`
            );
            return;
        }

        const eventPrice = Number(event.price || 0);

        // Free event flow (₹0): direct booking without Razorpay
        if (eventPrice === 0) {
            setBookingLoading(true);
            setBookingStageLabel('Confirming Free Booking...');
            try {
                const response = await createBooking({
                    eventId: id,
                    tickets: qty
                });

                const created = response.data?.booking;
                const ticketCode = created?.ticketCode;
                setConfirmedBooking(created || null);
                setBookingSuccess(
                    ticketCode
                        ? `${response.data.message || 'Tickets booked successfully.'} Reference: ${ticketCode}`
                        : response.data.message || 'Tickets booked successfully.'
                );
                await refreshEventAvailability();
                setTickets(1);
            } catch (err) {
                setBookingError(
                    err.response?.data?.message || 'Unable to complete your booking.'
                );
            } finally {
                setBookingLoading(false);
                setBookingStageLabel('');
            }
            return;
        }

        // Paid event flow: Razorpay Test Mode Checkout + server verification
        setBookingLoading(true);
        setBookingStageLabel('Creating Payment Order...');
        let orderData = null;

        try {
            const orderRes = await createPaymentOrder({
                eventId: id,
                tickets: qty
            });
            orderData = orderRes.data;

            await loadRazorpayCheckoutScript();
            if (typeof window.Razorpay !== 'function') {
                throw new Error('Razorpay Checkout SDK could not be initialized.');
            }
        } catch (err) {
            if (orderData?.bookingId) {
                try {
                    await markPaymentFailed({
                        bookingId: orderData.bookingId,
                        reason: 'Checkout could not be opened in browser.'
                    });
                } catch {
                    // Best-effort reservation release
                }
                await refreshEventAvailability();
            }
            setBookingError(
                err.response?.data?.message ||
                    err.message ||
                    'Unable to start payment checkout.'
            );
            setBookingLoading(false);
            setBookingStageLabel('');
            return;
        }

        let paymentHandled = false;

        const rzp = new window.Razorpay({
            key: orderData.keyId,
            amount: orderData.amount,
            currency: orderData.currency || 'INR',
            name: 'EventHub',
            description: `${event.title} (${qty} ${qty === 1 ? 'ticket' : 'tickets'})`,
            order_id: orderData.orderId,
            prefill: {
                name: orderData.prefill?.name || user?.name || '',
                email: orderData.prefill?.email || user?.email || ''
            },
            theme: {
                color: '#7655E9'
            },
            handler: async (rzpResponse) => {
                paymentHandled = true;
                setBookingLoading(true);
                setBookingStageLabel('Verifying Payment...');
                try {
                    const verifyRes = await verifyBookingPayment({
                        bookingId: orderData.bookingId,
                        razorpay_order_id: rzpResponse.razorpay_order_id,
                        razorpay_payment_id: rzpResponse.razorpay_payment_id,
                        razorpay_signature: rzpResponse.razorpay_signature
                    });

                    const verifiedBooking = verifyRes.data?.booking;
                    const ticketCode = verifiedBooking?.ticketCode;
                    setConfirmedBooking(verifiedBooking || null);
                    setBookingSuccess(
                        ticketCode
                            ? `${verifyRes.data.message || 'Payment verified and booking confirmed.'} Reference: ${ticketCode}`
                            : verifyRes.data.message || 'Payment verified and booking confirmed.'
                    );
                    await refreshEventAvailability();
                    setTickets(1);
                } catch (err) {
                    setConfirmedBooking(null);
                    setBookingError(
                        err.response?.data?.message ||
                            'Payment verification failed. Your booking has not been confirmed.'
                    );
                    await refreshEventAvailability();
                } finally {
                    setBookingLoading(false);
                    setBookingStageLabel('');
                }
            },
            modal: {
                ondismiss: async () => {
                    if (paymentHandled) return;
                    paymentHandled = true;
                    try {
                        await markPaymentFailed({
                            bookingId: orderData.bookingId,
                            reason: 'Payment checkout closed before completion.'
                        });
                    } catch {
                        // Best-effort release
                    }
                    await refreshEventAvailability();
                    setConfirmedBooking(null);
                    setBookingError(
                        'Payment cancelled before completion. No tickets were booked—you can retry safely.'
                    );
                    setBookingLoading(false);
                    setBookingStageLabel('');
                }
            }
        });

        rzp.on('payment.failed', async (failureResponse) => {
            if (paymentHandled) return;
            paymentHandled = true;
            const reason =
                failureResponse?.error?.description ||
                'Payment failed at Razorpay gateway.';
            try {
                await markPaymentFailed({
                    bookingId: orderData.bookingId,
                    reason
                });
            } catch {
                // Best-effort release
            }
            await refreshEventAvailability();
            setConfirmedBooking(null);
            setBookingError(`${reason} Please try again.`);
            setBookingLoading(false);
            setBookingStageLabel('');
        });

        setBookingStageLabel('Awaiting Payment in Checkout...');
        rzp.open();
    };

    if (loading) {
        return <LoadingSkeleton variant="details" />;
    }

    if (loadError || !event || !event._id) {
        return (
            <div className="eh-container eh-section">
                <button
                    type="button"
                    className="eh-back-btn"
                    onClick={() => navigate('/events')}
                >
                    <ArrowLeft size={16} aria-hidden="true" />
                    <span>Back to Events</span>
                </button>
                <ErrorMessage
                    title="Event unavailable"
                    message={loadError || 'This event could not be found.'}
                    onRetry={loadEvent}
                />
            </div>
        );
    }

    const imageSrc = getEventImage(event);
    const organizerName = event.organizer?.name || 'Verified Organizer';
    const organizerEmail = event.organizer?.email;

    return (
        <div className="eh-page">
            <div className="eh-container eh-section">
                <button
                    type="button"
                    className="eh-back-btn"
                    onClick={() => navigate('/events')}
                >
                    <ArrowLeft size={16} aria-hidden="true" />
                    <span>Back to Events</span>
                </button>

                <div className="eh-details-grid">
                    <div className="eh-details-main">
                        <div className="eh-details-cover">
                            {!imgError ? (
                                <img
                                    src={imageSrc}
                                    alt={event.title}
                                    referrerPolicy="no-referrer"
                                    onError={() => setImgError(true)}
                                />
                            ) : (
                                <div className="eh-img-fallback" aria-hidden="true">
                                    <Ticket size={44} />
                                </div>
                            )}
                            <div className="eh-event-scrim" aria-hidden="true" />
                            <span className="eh-event-media-cat">{event.category}</span>
                        </div>

                        <div className="eh-details-body">
                            <h1>{event.title}</h1>
                            <p className="eh-details-desc">{event.description}</p>

                            <h2>Event Information</h2>

                            <div className="eh-details-info-grid">
                                <div className="eh-info-tile">
                                    <CalendarDays size={20} aria-hidden="true" />
                                    <div>
                                        <small>Date</small>
                                        <strong>{formatEventDate(event.date)}</strong>
                                    </div>
                                </div>

                                <div className="eh-info-tile">
                                    <Clock size={20} aria-hidden="true" />
                                    <div>
                                        <small>Time</small>
                                        <strong>{event.time || 'Schedule TBD'}</strong>
                                    </div>
                                </div>

                                <div className="eh-info-tile">
                                    <MapPin size={20} aria-hidden="true" />
                                    <div>
                                        <small>Venue</small>
                                        <strong>{event.venue}</strong>
                                    </div>
                                </div>

                                <div className="eh-info-tile">
                                    <Ticket size={20} aria-hidden="true" />
                                    <div>
                                        <small>Ticket Capacity</small>
                                        <strong className="eh-tabular">
                                            {event.availableTickets} of {event.totalTickets}{' '}
                                            available
                                        </strong>
                                    </div>
                                </div>
                            </div>

                            <div className="eh-organizer-strip">
                                <div className="eh-organizer-avatar" aria-hidden="true">
                                    <User size={18} />
                                </div>
                                <div>
                                    <small>Hosted by</small>
                                    <strong>{organizerName}</strong>
                                    {organizerEmail && (
                                        <span className="eh-muted"> · {organizerEmail}</span>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <BookingPanel
                        event={event}
                        user={user}
                        tickets={tickets}
                        onTicketsChange={handleTicketsChange}
                        onBook={handleBooking}
                        bookingLoading={bookingLoading}
                        bookingStageLabel={bookingStageLabel}
                        confirmedBooking={confirmedBooking}
                        successMessage={bookingSuccess}
                        errorMessage={bookingError}
                    />
                </div>
            </div>
        </div>
    );
}

export default EventDetails;
