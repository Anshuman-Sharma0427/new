
import { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import {
    CalendarDays,
    Ticket,
    PlusCircle,
    Trash2,
    MapPin
} from 'lucide-react';

import API from '../services/api';
import { AuthContext } from '../context/AuthContext';

function OrganizerDashboard() {
    const { user } = useContext(AuthContext);

    const [events, setEvents] = useState([]);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    const fetchEvents = async () => {
        try {
            const response = await API.get('/events');

            const myEvents = response.data.filter((event) => {
                const organizerId = event.organizer?._id || event.organizer;
                return organizerId?.toString() === user?._id?.toString();
            });

            setEvents(myEvents);
            setError('');
        } catch (error) {
            setError('Unable to load your events.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEvents();
    }, []);

    const deleteEvent = async (id) => {
        const confirmed = window.confirm(
            'Are you sure you want to delete this event?'
        );

        if (!confirmed) return;

        try {
            await API.delete(`/events/${id}`);
            fetchEvents();
        } catch (error) {
            setError(
                error.response?.data?.message || 'Unable to delete event.'
            );
        }
    };

    return (
        <div className="organizer-dashboard-page">

            <section className="dashboard-header">
                <div>
                    <span>ORGANIZER PANEL</span>
                    <h1>Welcome, {user?.name || 'Organizer'}!</h1>
                    <p>Manage your events and track ticket availability.</p>
                </div>

                <Link to="/create-event" className="create-event-btn">
                    <PlusCircle size={19} />
                    Create New Event
                </Link>
            </section>

            <section className="dashboard-content">

                <div className="dashboard-stats">

                    <div className="dashboard-stat-card">
                        <CalendarDays size={28} />
                        <div>
                            <h2>{events.length}</h2>
                            <p>My Events</p>
                        </div>
                    </div>

                    <div className="dashboard-stat-card">
                        <Ticket size={28} />
                        <div>
                            <h2>
                                {events.reduce(
                                    (total, event) =>
                                        total + Number(event.availableTickets || 0),
                                    0
                                )}
                            </h2>
                            <p>Available Tickets</p>
                        </div>
                    </div>

                </div>

                <div className="dashboard-events-heading">
                    <div>
                        <h2>Manage Your Events</h2>
                        <p>View and manage the events you have created.</p>
                    </div>
                </div>

                {loading ? (
                    <p className="dashboard-message">Loading events...</p>
                ) : error ? (
                    <p className="dashboard-error">{error}</p>
                ) : events.length > 0 ? (

                    <div className="dashboard-events-grid">

                        {events.map((event) => (
                            <div className="dashboard-event-card" key={event._id}>

                                <div className="dashboard-event-banner">
                                    <span>{event.category}</span>
                                    <CalendarDays size={35} />
                                </div>

                                <div className="dashboard-event-content">
                                    <h3>{event.title}</h3>

                                    <p className="dashboard-event-date">
                                        <CalendarDays size={16} />
                                        {new Date(event.date).toLocaleDateString()}
                                    </p>

                                    <p className="dashboard-event-venue">
                                        <MapPin size={16} />
                                        {event.venue}
                                    </p>

                                    <div className="dashboard-event-footer">
                                        <div>
                                            <strong>{event.availableTickets}</strong>
                                            <small>Tickets available</small>
                                        </div>

                                        <button
                                            className="delete-event-btn"
                                            onClick={() => deleteEvent(event._id)}
                                        >
                                            <Trash2 size={16} />
                                            Delete
                                        </button>
                                    </div>
                                </div>

                            </div>
                        ))}

                    </div>

                ) : (
                    <div className="dashboard-empty">
                        <CalendarDays size={45} />
                        <h3>No events created yet</h3>
                        <p>Create your first event to get started.</p>
                        <Link to="/create-event" className="create-event-btn">
                            <PlusCircle size={18} />
                            Create Event
                        </Link>
                    </div>
                )}

            </section>
        </div>
    );
}

export default OrganizerDashboard;
