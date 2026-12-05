
import { useState, useEffect } from 'react';
import {
    Ticket,
    CalendarDays,
    MapPin,
    IndianRupee,
    XCircle
} from 'lucide-react';

import API from '../services/api';

function MyBookings() {
    const [bookings, setBookings] = useState([]);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    const fetchBookings = async () => {
        try {
            const response = await API.get('/bookings/my-bookings');
            setBookings(response.data);
            setError('');
        } catch (error) {
            setError('Unable to load your bookings.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBookings();
    }, []);

    const cancelBooking = async (id) => {
        const confirmed = window.confirm(
            'Are you sure you want to cancel this booking?'
        );

        if (!confirmed) return;

        try {
            await API.put(`/bookings/cancel/${id}`);
            fetchBookings();
        } catch (error) {
            setError(
                error.response?.data?.message || 'Unable to cancel booking.'
            );
        }
    };

    return (
        <div className="my-bookings-page">

            <section className="bookings-header">
                <span>YOUR EVENT HISTORY</span>
                <h1>My Bookings</h1>
                <p>Manage your tickets and keep track of your experiences.</p>
            </section>

            <section className="bookings-content">

                <div className="bookings-heading">
                    <div>
                        <h2>Your Tickets</h2>
                        <p>{bookings.length} bookings found</p>
                    </div>
                    <Ticket size={30} />
                </div>

                {loading ? (
                    <p className="bookings-message">Loading your bookings...</p>
                ) : error ? (
                    <p className="bookings-error">{error}</p>
                ) : bookings.length > 0 ? (
                    <div className="bookings-grid">

                        {bookings.map((booking) => (
                            <div className="my-booking-card" key={booking._id}>

                                <div className="my-booking-top">
                                    <div className="booking-ticket-icon">
                                        <Ticket size={25} />
                                    </div>

                                    <span className={`booking-status ${booking.status}`}>
                                        {booking.status}
                                    </span>
                                </div>

                                <h3>
                                    {booking.event?.title || 'Event unavailable'}
                                </h3>

                                <div className="my-booking-info">
                                    <p>
                                        <Ticket size={16} />
                                        {booking.tickets} Tickets
                                    </p>

                                    {booking.event?.date && (
                                        <p>
                                            <CalendarDays size={16} />
                                            {new Date(booking.event.date).toLocaleDateString()}
                                        </p>
                                    )}

                                    {booking.event?.venue && (
                                        <p>
                                            <MapPin size={16} />
                                            {booking.event.venue}
                                        </p>
                                    )}

                                    <p>
                                        <IndianRupee size={16} />
                                        Total: ₹{booking.totalAmount}
                                    </p>
                                </div>

                                <div className="ticket-code">
                                    <small>BOOKING TICKET CODE</small>
                                    <strong>{booking.ticketCode}</strong>
                                </div>

                                {booking.status === 'confirmed' && (
                                    <button
                                        className="cancel-booking-btn"
                                        onClick={() => cancelBooking(booking._id)}
                                    >
                                        <XCircle size={17} />
                                        Cancel Booking
                                    </button>
                                )}

                            </div>
                        ))}

                    </div>
                ) : (
                    <div className="empty-bookings">
                        <Ticket size={48} />
                        <h3>No bookings yet</h3>
                        <p>Your booked tickets will appear here.</p>
                    </div>
                )}

            </section>
        </div>
    );
}

export default MyBookings;
