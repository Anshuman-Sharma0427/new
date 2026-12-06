import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Ticket } from 'lucide-react';
import { cancelBooking, fetchMyBookings } from '../services/api';
import { isUpcomingEvent } from '../utils/eventImages';
import TicketCard from '../components/TicketCard';
import ConfirmationModal from '../components/ConfirmationModal';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

function MyBookings() {
    const [bookings, setBookings] = useState([]);
    const [activeTab, setActiveTab] = useState('upcoming');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionSuccess, setActionSuccess] = useState('');

    const [bookingToCancel, setBookingToCancel] = useState(null);
    const [cancelling, setCancelling] = useState(false);

    const loadBookings = async () => {
        setLoading(true);
        setError('');
        try {
            const response = await fetchMyBookings();
            setBookings(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    'Unable to load your bookings right now.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const response = await fetchMyBookings();
                if (active) {
                    setBookings(Array.isArray(response.data) ? response.data : []);
                    setError('');
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.message ||
                            'Unable to load your bookings right now.'
                    );
                }
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => {
            active = false;
        };
    }, []);

    const counts = useMemo(() => {
        const upcoming = bookings.filter(
            (b) => b.status === 'confirmed' && isUpcomingEvent(b.event?.date)
        ).length;
        const past = bookings.filter(
            (b) => b.status === 'confirmed' && !isUpcomingEvent(b.event?.date)
        ).length;
        const cancelled = bookings.filter((b) => b.status === 'cancelled').length;
        return { all: bookings.length, upcoming, past, cancelled };
    }, [bookings]);

    const filteredBookings = useMemo(() => {
        if (activeTab === 'upcoming') {
            return bookings.filter(
                (b) => b.status === 'confirmed' && isUpcomingEvent(b.event?.date)
            );
        }
        if (activeTab === 'past') {
            return bookings.filter(
                (b) => b.status === 'confirmed' && !isUpcomingEvent(b.event?.date)
            );
        }
        if (activeTab === 'cancelled') {
            return bookings.filter((b) => b.status === 'cancelled');
        }
        return bookings;
    }, [bookings, activeTab]);

    const handleConfirmCancel = async () => {
        if (!bookingToCancel) return;
        setCancelling(true);
        setError('');
        setActionSuccess('');
        try {
            const response = await cancelBooking(bookingToCancel._id);
            const serverMsg = response.data?.message;
            setActionSuccess(
                serverMsg ||
                    `Booking for "${bookingToCancel.event?.title || 'event'}" has been cancelled and tickets restored.`
            );
            setBookingToCancel(null);
            await loadBookings();
        } catch (err) {
            setError(
                err.response?.data?.message || 'Unable to cancel booking.'
            );
            setBookingToCancel(null);
        } finally {
            setCancelling(false);
        }
    };

    return (
        <div className="eh-page">
            <section className="eh-page-banner eh-page-banner-compact">
                <div className="eh-container">
                    <span className="eh-hero-eyebrow">Your Tickets &amp; History</span>
                    <h1>My Bookings</h1>
                    <p>
                        View digital ticket codes, track upcoming events, or manage
                        eligible cancellations.
                    </p>
                </div>
            </section>

            <section className="eh-container eh-section">
                <div className="eh-tabs-bar" role="tablist" aria-label="Booking filters">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'upcoming'}
                        className={`eh-filter-tab ${activeTab === 'upcoming' ? 'active' : ''}`}
                        onClick={() => setActiveTab('upcoming')}
                    >
                        Upcoming ({counts.upcoming})
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'past'}
                        className={`eh-filter-tab ${activeTab === 'past' ? 'active' : ''}`}
                        onClick={() => setActiveTab('past')}
                    >
                        Past ({counts.past})
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'cancelled'}
                        className={`eh-filter-tab ${activeTab === 'cancelled' ? 'active' : ''}`}
                        onClick={() => setActiveTab('cancelled')}
                    >
                        Cancelled ({counts.cancelled})
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'all'}
                        className={`eh-filter-tab ${activeTab === 'all' ? 'active' : ''}`}
                        onClick={() => setActiveTab('all')}
                    >
                        All ({counts.all})
                    </button>
                </div>

                {actionSuccess && (
                    <div className="eh-inline-alert success eh-mb-24" role="status">
                        <CheckCircle2 size={18} aria-hidden="true" />
                        <p>{actionSuccess}</p>
                    </div>
                )}

                {loading ? (
                    <LoadingSkeleton variant="cards" count={4} />
                ) : error ? (
                    <ErrorMessage
                        title="Could not load your bookings"
                        message={error}
                        onRetry={loadBookings}
                    />
                ) : filteredBookings.length > 0 ? (
                    <div className="eh-tickets-grid">
                        {filteredBookings.map((booking) => (
                            <TicketCard
                                key={booking._id}
                                booking={booking}
                                onRequestCancel={setBookingToCancel}
                            />
                        ))}
                    </div>
                ) : (
                    <EmptyState
                        icon={Ticket}
                        title={
                            bookings.length === 0
                                ? 'No bookings yet'
                                : `No ${activeTab} bookings`
                        }
                        description={
                            bookings.length === 0
                                ? 'Explore upcoming concerts, summits, and workshops to reserve your first tickets.'
                                : 'Switch tabs above or explore more upcoming events.'
                        }
                        actionLabel="Explore Events"
                        actionTo="/events"
                    />
                )}
            </section>

            <ConfirmationModal
                isOpen={Boolean(bookingToCancel)}
                title="Cancel this booking?"
                description={
                    bookingToCancel?.paymentStatus === 'paid' &&
                    Number(bookingToCancel?.totalAmount || 0) > 0
                        ? `Are you sure you want to cancel your ${
                              bookingToCancel?.tickets || 1
                          } paid ticket(s) for "${
                              bookingToCancel?.event?.title || 'this event'
                          }"? A simulated demo refund will be completed immediately and reserved seats restored.`
                        : `Are you sure you want to cancel your ${
                              bookingToCancel?.tickets || 1
                          } ticket(s) for "${
                              bookingToCancel?.event?.title || 'this event'
                          }"? Released seats return to public availability immediately.`
                }
                confirmLabel={
                    bookingToCancel?.paymentStatus === 'paid' &&
                    Number(bookingToCancel?.totalAmount || 0) > 0
                        ? 'Cancel & Simulate Refund'
                        : 'Cancel Booking'
                }
                cancelLabel="Keep Booking"
                loading={cancelling}
                onConfirm={handleConfirmCancel}
                onCancel={() => setBookingToCancel(null)}
            />
        </div>
    );
}

export default MyBookings;
