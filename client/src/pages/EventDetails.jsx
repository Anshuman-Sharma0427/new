
import { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    CalendarDays,
    Clock,
    MapPin,
    Ticket,
    ArrowLeft
} from 'lucide-react';

import API from '../services/api';
import { AuthContext } from '../context/AuthContext';

function EventDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useContext(AuthContext);

    const [event, setEvent] = useState(null);
    const [tickets, setTickets] = useState(1);
    const [message, setMessage] = useState('');

    useEffect(() => {
        const fetchEvent = async () => {
            try {
                const response = await API.get(`/events/${id}`);
                setEvent(response.data);
            } catch (error) {
                setMessage('Unable to load event details.');
            }
        };

        fetchEvent();
    }, [id]);

    const handleBooking = async () => {
        if (!user) {
            navigate('/login');
            return;
        }

        if (Number(tickets) < 1 || Number(tickets) > event.availableTickets) {
            setMessage('Please select a valid number of tickets.');
            return;
        }

        try {
            const response = await API.post('/bookings', {
                eventId: id,
                tickets: Number(tickets)
            });

            setMessage(response.data.message);

            const updatedEvent = await API.get(`/events/${id}`);
            setEvent(updatedEvent.data);
            setTickets(1);
        } catch (error) {
            setMessage(
                error.response?.data?.message || 'Booking failed'
            );
        }
    };

    if (!event) {
        return (
            <div className="details-loading">
                {message || 'Loading event...'}
            </div>
        );
    }

    return (
        <div className="event-details-page">

            <button
                className="back-button"
                onClick={() => navigate('/events')}
            >
                <ArrowLeft size={17} /> Back to Events
            </button>

            <div className="details-layout">

                <div className="details-main">
                    <div className="details-banner">
                        <span>{event.category}</span>
                        <Ticket size={65} />
                    </div>

                    <div className="details-description">
                        <h1>{event.title}</h1>

                        <p>{event.description}</p>

                        <h2>Event Information</h2>

                        <div className="details-info-grid">
                            <div className="details-info-item">
                                <CalendarDays size={23} />
                                <div>
                                    <small>Event Date</small>
                                    <strong>
                                        {new Date(event.date).toLocaleDateString()}
                                    </strong>
                                </div>
                            </div>

                            <div className="details-info-item">
                                <Clock size={23} />
                                <div>
                                    <small>Event Time</small>
                                    <strong>{event.time}</strong>
                                </div>
                            </div>

                            <div className="details-info-item">
                                <MapPin size={23} />
                                <div>
                                    <small>Venue</small>
                                    <strong>{event.venue}</strong>
                                </div>
                            </div>

                            <div className="details-info-item">
                                <Ticket size={23} />
                                <div>
                                    <small>Available Tickets</small>
                                    <strong>{event.availableTickets}</strong>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <aside className="booking-card">
                    <span className="booking-label">BOOK YOUR EXPERIENCE</span>

                    <h2>₹{event.price}</h2>
                    <p className="per-ticket">Price per ticket</p>

                    <hr />

                    <label>Number of Tickets</label>

                    <input
                        type="number"
                        min="1"
                        max={event.availableTickets}
                        value={tickets}
                        onChange={(e) => setTickets(e.target.value)}
                        disabled={event.availableTickets === 0}
                    />

                    <div className="booking-total">
                        <span>Total Amount</span>
                        <strong>
                            ₹{event.price * (Number(tickets) || 0)}
                        </strong>
                    </div>

                    {event.availableTickets > 0 ? (
                        <button
                            className="book-now-btn"
                            onClick={handleBooking}
                        >
                            <Ticket size={18} /> Book Tickets
                        </button>
                    ) : (
                        <p className="sold-out">Tickets Sold Out</p>
                    )}

                    {message && (
                        <p className="booking-message">{message}</p>
                    )}

                    <p className="booking-note">
                        Secure your spot and enjoy the experience!
                    </p>
                </aside>

            </div>
        </div>
    );
}

export default EventDetails;
