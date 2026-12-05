
import { Link } from 'react-router-dom';
import {
    CalendarDays,
    MapPin,
    Ticket,
    ArrowRight
} from 'lucide-react';

function EventCard({ event }) {
    return (
        <div className="event-card">
            <div className="event-card-banner">
                <span className="event-category">
                    {event.category}
                </span>
                <Ticket size={42} />
            </div>

            <div className="event-card-content">
                <h3>{event.title}</h3>

                <p className="event-description">
                    {event.description}
                </p>

                <div className="event-info">
                    <span>
                        <CalendarDays size={16} />
                        {new Date(event.date).toLocaleDateString()}
                    </span>

                    <span>
                        <MapPin size={16} />
                        {event.venue}
                    </span>
                </div>

                <div className="event-card-bottom">
                    <div>
                        <small>Ticket Price</small>
                        <h3>₹{event.price}</h3>
                    </div>

                    <Link
                        to={`/events/${event._id}`}
                        className="event-view-btn"
                    >
                        View Details <ArrowRight size={16} />
                    </Link>
                </div>

                <p className="ticket-availability">
                    {event.availableTickets} tickets available
                </p>
            </div>
        </div>
    );
}

export default EventCard;
