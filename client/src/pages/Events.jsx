
import { useState, useEffect } from 'react';
import { Search, CalendarDays } from 'lucide-react';
import API from '../services/api';
import EventCard from '../components/EventCard';

function Events() {
    const [events, setEvents] = useState([]);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchEvents = async () => {
            try {
                const response = await API.get('/events');
                setEvents(response.data);
            } catch (error) {
                setError('Unable to load events. Please try again.');
            } finally {
                setLoading(false);
            }
        };

        fetchEvents();
    }, []);

    const filteredEvents = events.filter((event) => {
        const matchesSearch =
            event.title.toLowerCase().includes(search.toLowerCase()) ||
            event.category.toLowerCase().includes(search.toLowerCase());

        const matchesCategory =
            category === '' || event.category === category;

        return matchesSearch && matchesCategory;
    });

    return (
        <div className="events-page">
            <section className="events-header">
                <span>FIND YOUR NEXT EXPERIENCE</span>
                <h1>Explore Amazing Events</h1>
                <p>
                    Discover concerts, sports, workshops and
                    unforgettable experiences.
                </p>

                <div className="event-search">
                    <Search size={21} />
                    <input
                        type="text"
                        placeholder="Search events by name or category..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </section>

            <section className="events-content">
                <div className="events-toolbar">
                    <div>
                        <h2>Discover Events</h2>
                        <p>{filteredEvents.length} events found</p>
                    </div>

                    <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                    >
                        <option value="">All Categories</option>
                        <option value="Music">Music</option>
                        <option value="Sports">Sports</option>
                        <option value="Technology">Technology</option>
                        <option value="Education">Education</option>
                        <option value="Business">Business</option>
                        <option value="Entertainment">Entertainment</option>
                    </select>
                </div>

                {loading ? (
                    <p>Loading events...</p>
                ) : error ? (
                    <p className="error-message">{error}</p>
                ) : filteredEvents.length > 0 ? (
                    <div className="events-grid">
                        {filteredEvents.map((event) => (
                            <EventCard key={event._id} event={event} />
                        ))}
                    </div>
                ) : (
                    <div className="no-events">
                        <CalendarDays size={45} />
                        <h3>No events found</h3>
                        <p>Try another search or category.</p>
                    </div>
                )}
            </section>
        </div>
    );
}

export default Events;
