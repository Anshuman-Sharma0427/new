import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
    ArrowRight,
    CalendarCheck,
    ShieldCheck,
    Ticket,
    Users
} from 'lucide-react';
import { fetchEvents } from '../services/api';
import { CATEGORIES, HERO_IMAGE } from '../utils/eventImages';
import SearchBar from '../components/SearchBar';
import CategoryCard from '../components/CategoryCard';
import EventCard from '../components/EventCard';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

function Home() {
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [searchCategory, setSearchCategory] = useState('');
    const [heroImgError, setHeroImgError] = useState(false);

    const [events, setEvents] = useState([]);
    const [loadingEvents, setLoadingEvents] = useState(true);
    const [eventsError, setEventsError] = useState('');

    const loadFeaturedEvents = async () => {
        setLoadingEvents(true);
        setEventsError('');
        try {
            const response = await fetchEvents();
            const list = Array.isArray(response.data) ? response.data : [];
            setEvents(list.slice(0, 6));
        } catch (err) {
            setEventsError(
                err.response?.data?.message ||
                    'Unable to fetch featured events right now.'
            );
        } finally {
            setLoadingEvents(false);
        }
    };

    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const response = await fetchEvents();
                if (active) {
                    const list = Array.isArray(response.data) ? response.data : [];
                    setEvents(list.slice(0, 6));
                    setEventsError('');
                }
            } catch (err) {
                if (active) {
                    setEventsError(
                        err.response?.data?.message ||
                            'Unable to fetch featured events right now.'
                    );
                }
            } finally {
                if (active) setLoadingEvents(false);
            }
        })();
        return () => {
            active = false;
        };
    }, []);

    const handleHeroSearch = ({ query, category }) => {
        const params = new URLSearchParams();
        if (query?.trim()) params.set('q', query.trim());
        if (category) params.set('category', category);
        const searchStr = params.toString();
        navigate(searchStr ? `/events?${searchStr}` : '/events');
    };

    return (
        <div className="eh-home">
            {/* Hero Section */}
            <section className="eh-hero">
                <div className="eh-hero-media">
                    {!heroImgError ? (
                        <img
                            src={HERO_IMAGE}
                            alt="Live concert stage illuminated before an energetic audience"
                            referrerPolicy="no-referrer"
                            onError={() => setHeroImgError(true)}
                        />
                    ) : (
                        <div className="eh-hero-fallback" aria-hidden="true" />
                    )}
                    <div className="eh-hero-scrim" aria-hidden="true" />
                </div>

                <div className="eh-container eh-hero-inner">
                    <div className="eh-hero-copy">
                        <span className="eh-hero-eyebrow">Curated Live Experiences</span>
                        <h1>
                            Discover Events.
                            <br />
                            <span>Make Memories.</span>
                        </h1>
                        <p>
                            Find amazing experiences happening around you. Book your
                            tickets and be part of unforgettable moments.
                        </p>

                        <div className="eh-hero-actions">
                            <Link to="/events" className="eh-btn eh-btn-primary">
                                <span>Explore Events</span>
                                <ArrowRight size={17} aria-hidden="true" />
                            </Link>
                            <Link to="/signup" className="eh-btn eh-btn-outline-light">
                                Get Started
                            </Link>
                        </div>
                    </div>

                    <div className="eh-hero-search-dock">
                        <SearchBar
                            value={searchQuery}
                            onChange={setSearchQuery}
                            category={searchCategory}
                            onCategoryChange={setSearchCategory}
                            showCategory
                            onSubmit={handleHeroSearch}
                            placeholder="Search concerts, tech summits, workshops..."
                            buttonLabel="Find Events"
                        />
                    </div>
                </div>
            </section>

            {/* Browse Categories */}
            <section className="eh-section eh-container">
                <div className="eh-section-head">
                    <div>
                        <span className="eh-kicker">Explore by Interest</span>
                        <h2>Browse Categories</h2>
                    </div>
                    <Link to="/events" className="eh-section-link">
                        <span>View all events</span>
                        <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                </div>

                <div className="eh-categories-grid">
                    {CATEGORIES.map((category) => (
                        <CategoryCard key={category.name} category={category} />
                    ))}
                </div>
            </section>

            {/* Featured Events */}
            <section className="eh-section eh-section-alt">
                <div className="eh-container">
                    <div className="eh-section-head">
                        <div>
                            <span className="eh-kicker">Live on EventHub</span>
                            <h2>Featured Events</h2>
                        </div>
                        <Link to="/events" className="eh-section-link">
                            <span>See full catalog</span>
                            <ArrowRight size={16} aria-hidden="true" />
                        </Link>
                    </div>

                    {loadingEvents ? (
                        <LoadingSkeleton variant="cards" count={3} />
                    ) : eventsError ? (
                        <ErrorMessage
                            title="Could not load featured events"
                            message={eventsError}
                            onRetry={loadFeaturedEvents}
                        />
                    ) : events.length > 0 ? (
                        <div className="eh-events-grid">
                            {events.map((event) => (
                                <EventCard key={event._id} event={event} />
                            ))}
                        </div>
                    ) : (
                        <EmptyState
                            icon={Ticket}
                            title="No events published yet"
                            description="Be the first organizer to publish an upcoming concert, conference, or workshop on EventHub."
                            actionLabel="Create an Event"
                            actionTo="/signup"
                        />
                    )}
                </div>
            </section>

            {/* Why Choose EventHub & How It Works */}
            <section className="eh-section eh-container">
                <div className="eh-editorial-split">
                    <div className="eh-editorial-col">
                        <span className="eh-kicker">Why Choose EventHub</span>
                        <h2>Built for attendees and organizers alike.</h2>
                        <p className="eh-editorial-lead">
                            Every booking updates real-time seat inventory and generates a
                            unique ticket reference you can access anytime.
                        </p>

                        <div className="eh-feature-list">
                            <div className="eh-feature-item">
                                <ShieldCheck size={20} aria-hidden="true" />
                                <div>
                                    <h3>Verified Ticket Inventory</h3>
                                    <p>
                                        Ticket quantities update atomically on booking and
                                        automatically restore if a reservation is cancelled.
                                    </p>
                                </div>
                            </div>
                            <div className="eh-feature-item">
                                <CalendarCheck size={20} aria-hidden="true" />
                                <div>
                                    <h3>Instant Digital Passes</h3>
                                    <p>
                                        Access all upcoming and past bookings with unique
                                        ticket codes from one clean dashboard.
                                    </p>
                                </div>
                            </div>
                            <div className="eh-feature-item">
                                <Users size={20} aria-hidden="true" />
                                <div>
                                    <h3>Dedicated Organizer Workspace</h3>
                                    <p>
                                        Publish events, adjust ticket capacity, and monitor
                                        remaining seats from your organizer panel.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="eh-how-card">
                        <span className="eh-kicker">How It Works</span>
                        <h2>From discovery to entry in three steps.</h2>

                        <ol className="eh-steps-list">
                            <li>
                                <span className="eh-step-num eh-mono">01</span>
                                <div>
                                    <h3>Browse &amp; Filter</h3>
                                    <p>
                                        Search by event name, category, or upcoming schedule to
                                        find experiences that fit your calendar.
                                    </p>
                                </div>
                            </li>
                            <li>
                                <span className="eh-step-num eh-mono">02</span>
                                <div>
                                    <h3>Select Tickets</h3>
                                    <p>
                                        Choose your ticket quantity with live price calculation
                                        and real-time availability checks.
                                    </p>
                                </div>
                            </li>
                            <li>
                                <span className="eh-step-num eh-mono">03</span>
                                <div>
                                    <h3>Manage in My Bookings</h3>
                                    <p>
                                        View your unique ticket code, check venue details, or
                                        cancel upcoming reservations when needed.
                                    </p>
                                </div>
                            </li>
                        </ol>
                    </div>
                </div>
            </section>

            {/* Organizer CTA */}
            <section className="eh-section-cta eh-container">
                <div className="eh-cta-box">
                    <div>
                        <span className="eh-kicker">For Event Organizers</span>
                        <h2>Ready to host your next gathering?</h2>
                        <p>
                            Create an organizer account to publish events, manage ticket
                            pricing, and keep your audience informed.
                        </p>
                    </div>
                    <div className="eh-cta-actions">
                        <Link to="/signup" className="eh-btn eh-btn-primary">
                            <span>Start Organizing</span>
                            <ArrowRight size={17} aria-hidden="true" />
                        </Link>
                        <Link to="/events" className="eh-btn eh-btn-outline">
                            Browse Events
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    );
}

export default Home;