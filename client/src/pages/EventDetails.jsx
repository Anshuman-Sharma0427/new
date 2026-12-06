import { useCallback, useContext, useEffect, useState } from 'react';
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
    confirmDemoPayment,
    createBooking,
    createPaymentOrder,
    fetchEventById,
    markPaymentFailed
} from '../services/api';
import { formatEventDate, getEventImage } from '../utils/eventImages';
import BookingPanel from '../components/BookingPanel';
import DemoPaymentModal from '../components/DemoPaymentModal';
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

    // Simulated demo payment modal state
    const [demoSession, setDemoSession] = useState(null);
    const [paymentMethod, setPaymentMethod] = useState('demo_card');
    const [modalProcessing, setModalProcessing] = useState(false);
    const [modalAction, setModalAction] = useState('');
    const [modalFailureMessage, setModalFailureMessage] = useState('');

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

    const refreshEventAvailability = useCallback(async () => {
        try {
            const refreshed = await fetchEventById(id);
            setEvent(refreshed.data);
        } catch {
            // Ignore silent refresh error
        }
    }, [id]);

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

        // Free event flow (₹0): immediate confirmation without payment screen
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
                        ? `${response.data.message || 'Booking confirmed.'} Reference: ${ticketCode}`
                        : response.data.message || 'Booking confirmed.'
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

        // Paid event flow: reserve seats & launch simulated demo payment screen
        setBookingLoading(true);
        setBookingStageLabel('Reserving Tickets...');
        setModalFailureMessage('');
        setPaymentMethod('demo_card');

        try {
            const orderRes = await createPaymentOrder({
                eventId: id,
                tickets: qty
            });
            setDemoSession(orderRes.data);
            setBookingStageLabel('Awaiting Payment...');
            await refreshEventAvailability();
        } catch (err) {
            setBookingError(
                err.response?.data?.message ||
                    err.message ||
                    'Unable to initialize demo payment checkout.'
            );
            setBookingLoading(false);
            setBookingStageLabel('');
        }
    };

    const handlePayNow = async (selectedMethod) => {
        if (!demoSession || modalProcessing) return;
        setModalProcessing(true);
        setModalAction('pay');
        setBookingStageLabel('Confirming Demo Payment...');

        try {
            const res = await confirmDemoPayment({
                bookingId: demoSession.bookingId,
                paymentMethod: selectedMethod
            });

            const verifiedBooking = res.data?.booking;
            const ticketCode = verifiedBooking?.ticketCode;
            setConfirmedBooking(verifiedBooking || null);
            setBookingSuccess(
                ticketCode
                    ? `Payment successful — Booking confirmed. Reference: ${ticketCode}`
                    : 'Payment successful — Booking confirmed.'
            );
            setDemoSession(null);
            setModalFailureMessage('');
            await refreshEventAvailability();
            setTickets(1);
        } catch (err) {
            const msg =
                err.response?.data?.message ||
                'Demo payment confirmation failed. Please try again.';
            setModalFailureMessage(msg);
            setBookingError(msg);
            await refreshEventAvailability();
        } finally {
            setModalProcessing(false);
            setModalAction('');
            setBookingLoading(false);
            setBookingStageLabel('');
        }
    };

    const handleSimulateFailure = async () => {
        if (!demoSession || modalProcessing) return;
        setModalProcessing(true);
        setModalAction('fail');
        setBookingStageLabel('Handling Payment Failure...');

        const failureReason =
            'Simulated payment failure triggered in demo gateway. Reserved tickets have been released.';
        try {
            await markPaymentFailed({
                bookingId: demoSession.bookingId,
                outcome: 'failed',
                reason: failureReason
            });
            setModalFailureMessage(failureReason);
            setConfirmedBooking(null);
            setBookingError('Payment failed — Reserved tickets were released.');
            await refreshEventAvailability();
        } catch (err) {
            setModalFailureMessage(
                err.response?.data?.message || 'Unable to simulate payment failure.'
            );
        } finally {
            setModalProcessing(false);
            setModalAction('');
            setBookingLoading(false);
            setBookingStageLabel('');
        }
    };

    const handleCancelPayment = useCallback(async () => {
        if (!demoSession || modalProcessing) return;

        if (modalFailureMessage) {
            setDemoSession(null);
            setModalFailureMessage('');
            setBookingLoading(false);
            setBookingStageLabel('');
            return;
        }

        setModalProcessing(true);
        setModalAction('cancel');
        try {
            await markPaymentFailed({
                bookingId: demoSession.bookingId,
                outcome: 'cancelled',
                reason: 'Demo payment cancelled by user before completion.'
            });
            await refreshEventAvailability();
            setConfirmedBooking(null);
            setBookingError(
                'Payment cancelled before completion. No tickets were booked and reserved seats were released.'
            );
        } catch {
            // Best-effort release
        } finally {
            setDemoSession(null);
            setModalFailureMessage('');
            setModalProcessing(false);
            setModalAction('');
            setBookingLoading(false);
            setBookingStageLabel('');
        }
    }, [demoSession, modalProcessing, modalFailureMessage, refreshEventAvailability]);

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

            <DemoPaymentModal
                session={demoSession}
                paymentMethod={paymentMethod}
                onPaymentMethodChange={setPaymentMethod}
                processing={modalProcessing}
                processingAction={modalAction}
                failureMessage={modalFailureMessage}
                onPayNow={handlePayNow}
                onSimulateFailure={handleSimulateFailure}
                onCancelPayment={handleCancelPayment}
            />
        </div>
    );
}

export default EventDetails;
