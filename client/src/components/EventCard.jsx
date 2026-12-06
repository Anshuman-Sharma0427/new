import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, MapPin, Ticket } from 'lucide-react';
import {
    formatCurrency,
    formatEventDate,
    getEventImage
} from '../utils/eventImages';

function EventCard({ event }) {
    const [imgError, setImgError] = useState(false);
    const imageSrc = getEventImage(event);
    const available = Number(event.availableTickets ?? 0);
    const isSoldOut = available <= 0;

    return (
        <article className="eh-event-card">
            <Link to={`/events/${event._id}`} className="eh-event-media">
                {!imgError ? (
                    <img
                        src={imageSrc}
                        alt={event.title}
                        referrerPolicy="no-referrer"
                        onError={() => setImgError(true)}
                    />
                ) : (
                    <div className="eh-img-fallback" aria-hidden="true">
                        <Ticket size={34} />
                    </div>
                )}
                <div className="eh-event-scrim" aria-hidden="true" />
                <span className="eh-event-media-cat">{event.category}</span>
            </Link>

            <div className="eh-event-body">
                <div className="eh-event-meta-line">
                    <span>
                        <CalendarDays size={14} aria-hidden="true" />
                        {formatEventDate(event.date)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="eh-truncate">
                        <MapPin size={14} aria-hidden="true" />
                        {event.venue}
                    </span>
                </div>

                <h3 className="eh-event-title">
                    <Link to={`/events/${event._id}`}>{event.title}</Link>
                </h3>

                <p className="eh-event-desc">{event.description}</p>

                <div className="eh-event-footer">
                    <div>
                        <span className="eh-price eh-tabular">
                            {Number(event.price) === 0 ? 'Free' : formatCurrency(event.price)}
                        </span>
                        <span className={`eh-avail ${isSoldOut ? 'sold-out' : ''}`}>
                            {isSoldOut
                                ? 'Sold Out'
                                : `${available.toLocaleString('en-IN')} tickets left`}
                        </span>
                    </div>

                    <Link to={`/events/${event._id}`} className="eh-btn eh-btn-primary eh-btn-sm">
                        <span>View Details</span>
                        <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                </div>
            </div>
        </article>
    );
}

export default EventCard;
