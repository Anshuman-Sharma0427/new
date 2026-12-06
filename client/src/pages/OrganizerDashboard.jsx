import { useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    AlertCircle,
    CalendarDays,
    CheckCircle2,
    Edit3,
    IndianRupee,
    Loader2,
    PlusCircle,
    QrCode,
    Sparkles,
    Ticket,
    Trash2,
    Users
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
// TEMPORARY DEMO SEED START: Remove createEvent import if no longer needed after seeding
import {
    createEvent,
    deleteEvent,
    fetchEvents,
    fetchOrganizerStats
} from '../services/api';
// TEMPORARY DEMO SEED END
import {
    formatCurrency,
    formatEventDate,
    getEventImage,
    isUpcomingEvent
} from '../utils/eventImages';
import StatCard from '../components/StatCard';
import ConfirmationModal from '../components/ConfirmationModal';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

// TEMPORARY DEMO SEED START: Remove DEMO_EVENTS after seeding sample events
const DEMO_EVENTS = [
    {
        title: 'Indie Soundwave Live 2026',
        category: 'Music',
        date: '2026-12-22',
        time: '19:00',
        venue: 'Phoenix Marketcity Arena, Bengaluru',
        price: 1499,
        totalTickets: 250,
        description:
            'An indie rock and electronic music showcase featuring emerging artists and live performances.'
    },
    {
        title: 'India AI & Cloud Developers Summit',
        category: 'Technology',
        date: '2026-12-28',
        time: '09:30',
        venue: 'KTPO Convention Centre, Whitefield, Bengaluru',
        price: 999,
        totalTickets: 400,
        description:
            'A technology summit featuring discussions and sessions on artificial intelligence, cloud computing, and modern software development.'
    },
    {
        title: 'Midnight City 10K Marathon',
        category: 'Sports',
        date: '2027-01-10',
        time: '06:00',
        venue: 'Cubbon Park Pavilion, Bengaluru',
        price: 599,
        totalTickets: 600,
        description:
            'A city running event offering 5K and 10K participation categories.'
    },
    {
        title: 'Founders & FinTech Growth Forum',
        category: 'Business',
        date: '2027-01-18',
        time: '10:00',
        venue: 'Taj MG Road Conference Hall, Bengaluru',
        price: 2499,
        totalTickets: 150,
        description:
            'A business forum with expert panels, founder discussions, networking, and fintech roundtables.'
    },
    {
        title: 'Full-Stack MERN Architecture Workshop',
        category: 'Education',
        date: '2026-12-26',
        time: '14:00',
        venue: 'Innovation Hub Auditorium, Koramangala, Bengaluru',
        price: 0,
        totalTickets: 120,
        description:
            'A practical workshop covering MongoDB, Express, React, Node.js, API design, and full-stack application architecture.'
    },
    {
        title: 'Winter Night Comedy & Arts Carnival',
        category: 'Entertainment',
        date: '2027-01-04',
        time: '18:30',
        venue: 'Jawaharlal Nehru Indoor Amphitheatre, Pune',
        price: 799,
        totalTickets: 300,
        description:
            'An evening carnival featuring comedy performances, food, art, and acoustic music.'
    }
];
// TEMPORARY DEMO SEED END

function OrganizerDashboard() {
    const { user } = useContext(AuthContext);
    const currentUserId = user?.id || user?._id;

    const [events, setEvents] = useState([]);
    const [serverStats, setServerStats] = useState(null);
    const [tab, setTab] = useState('all');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    // TEMPORARY DEMO SEED START: Remove seeding state after seeding sample events
    const [seedingDemo, setSeedingDemo] = useState(false);
    const [seedProgress, setSeedProgress] = useState({ completed: 0, total: DEMO_EVENTS.length });
    const [seedError, setSeedError] = useState('');
    const [seedCompleted, setSeedCompleted] = useState(false);
    // TEMPORARY DEMO SEED END

    const [eventToDelete, setEventToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const loadOrganizerEvents = async () => {
        setLoading(true);
        setError('');
        try {
            const [eventsResult, statsResult] = await Promise.allSettled([
                fetchEvents(),
                fetchOrganizerStats()
            ]);
            if (eventsResult.status === 'fulfilled') {
                const list = Array.isArray(eventsResult.value.data)
                    ? eventsResult.value.data
                    : [];
                const mine = list.filter((event) => {
                    const orgId = event.organizer?._id || event.organizer;
                    return orgId && currentUserId && orgId.toString() === currentUserId.toString();
                });
                setEvents(mine);
            } else {
                throw eventsResult.reason;
            }
            if (statsResult.status === 'fulfilled') {
                setServerStats(statsResult.value.data);
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    'Unable to load your organizer events.'
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const [eventsResult, statsResult] = await Promise.allSettled([
                    fetchEvents(),
                    fetchOrganizerStats()
                ]);
                if (eventsResult.status === 'fulfilled') {
                    const list = Array.isArray(eventsResult.value.data)
                        ? eventsResult.value.data
                        : [];
                    const mine = list.filter((event) => {
                        const orgId = event.organizer?._id || event.organizer;
                        return orgId && currentUserId && orgId.toString() === currentUserId.toString();
                    });
                    if (active) {
                        setEvents(mine);
                        setError('');
                    }
                } else if (active) {
                    const err = eventsResult.reason;
                    setError(
                        err?.response?.data?.message ||
                            'Unable to load your organizer events.'
                    );
                }
                if (active && statsResult.status === 'fulfilled') {
                    setServerStats(statsResult.value.data);
                }
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => {
            active = false;
        };
    }, [currentUserId]);

    const stats = useMemo(() => {
        const hasValidServerStats =
            Boolean(serverStats) &&
            typeof serverStats === 'object' &&
            Number.isFinite(Number(serverStats.totalAttendees)) &&
            Number.isFinite(Number(serverStats.totalRevenue));

        let fallbackSold = 0;
        let totalAvailable = 0;
        let fallbackRevenue = 0;

        for (const ev of events) {
            const total = Number(ev.totalTickets || 0);
            const avail = Number(ev.availableTickets || 0);
            const sold = Math.max(0, total - avail);
            const price = Number(ev.price || 0);

            fallbackSold += sold;
            totalAvailable += avail;
            fallbackRevenue += sold * price;
        }

        return {
            totalEvents:
                hasValidServerStats && Number.isFinite(Number(serverStats.totalEvents))
                    ? Number(serverStats.totalEvents)
                    : events.length,
            totalSold: hasValidServerStats
                ? Number(serverStats.totalAttendees)
                : fallbackSold,
            totalAvailable:
                hasValidServerStats &&
                Number.isFinite(Number(serverStats.totalAvailableTickets))
                    ? Number(serverStats.totalAvailableTickets)
                    : totalAvailable,
            totalRevenue: hasValidServerStats
                ? Number(serverStats.totalRevenue)
                : fallbackRevenue,
            usingServerStats: hasValidServerStats
        };
    }, [events, serverStats]);

    const filteredEvents = useMemo(() => {
        if (tab === 'upcoming') {
            return events.filter((ev) => isUpcomingEvent(ev.date));
        }
        if (tab === 'past') {
            return events.filter((ev) => !isUpcomingEvent(ev.date));
        }
        return events;
    }, [events, tab]);

    const handleConfirmDelete = async () => {
        if (!eventToDelete) return;
        setDeleting(true);
        setError('');
        setNotice('');
        try {
            await deleteEvent(eventToDelete._id);
            setNotice(`"${eventToDelete.title}" has been deleted.`);
            setEventToDelete(null);
            await loadOrganizerEvents();
        } catch (err) {
            setError(
                err.response?.data?.message || 'Unable to delete event.'
            );
            setEventToDelete(null);
        } finally {
            setDeleting(false);
        }
    };

    // TEMPORARY DEMO SEED START: Remove handleAddDemoEvents after seeding sample events
    const handleAddDemoEvents = async () => {
        if (user?.role !== 'organizer' || seedingDemo) return;

        setSeedingDemo(true);
        setNotice('');
        setSeedError('');
        setSeedCompleted(false);
        setSeedProgress({ completed: 0, total: DEMO_EVENTS.length });

        let createdCount = 0;
        let skippedCount = 0;
        const failures = [];

        try {
            const latestRes = await fetchEvents();
            const allLatest = Array.isArray(latestRes.data) ? latestRes.data : [];
            const existingTitles = new Set(
                allLatest
                    .filter((ev) => {
                        const orgId = ev.organizer?._id || ev.organizer;
                        return (
                            !currentUserId ||
                            !orgId ||
                            orgId.toString() === currentUserId.toString()
                        );
                    })
                    .map((ev) => (ev.title || '').trim().toLowerCase())
            );

            for (let i = 0; i < DEMO_EVENTS.length; i += 1) {
                const demo = DEMO_EVENTS[i];
                const normalizedTitle = demo.title.trim().toLowerCase();

                if (existingTitles.has(normalizedTitle)) {
                    skippedCount += 1;
                    setSeedProgress({ completed: i + 1, total: DEMO_EVENTS.length });
                    continue;
                }

                try {
                    await createEvent(demo);
                    createdCount += 1;
                    existingTitles.add(normalizedTitle);
                } catch (err) {
                    const reason =
                        err.response?.data?.message ||
                        err.message ||
                        'Request failed';
                    failures.push(`${demo.title}: ${reason}`);
                }

                setSeedProgress({ completed: i + 1, total: DEMO_EVENTS.length });
            }

            if (createdCount > 0) {
                await loadOrganizerEvents();
                setSeedCompleted(true);
            }

            if (failures.length === 0) {
                if (createdCount > 0 && skippedCount > 0) {
                    setNotice(
                        `Created ${createdCount} new demo event(s) and skipped ${skippedCount} already existing event(s).`
                    );
                } else if (createdCount > 0) {
                    setNotice(
                        `Successfully created ${createdCount} demo event(s) under your organizer account.`
                    );
                } else {
                    setNotice(
                        `All ${skippedCount} demo events already exist under your organizer account (0 new events created).`
                    );
                    setSeedCompleted(true);
                }
            } else {
                const summaryParts = [];
                if (createdCount > 0) summaryParts.push(`Created ${createdCount} event(s)`);
                if (skippedCount > 0) summaryParts.push(`skipped ${skippedCount} existing`);
                summaryParts.push(
                    `${failures.length} failed (${failures.join('; ')})`
                );
                setSeedError(
                    `${summaryParts.join(', ')}. You can click "Add 6 Demo Events" again to retry only the remaining events.`
                );
            }
        } catch (err) {
            setSeedError(
                err.response?.data?.message ||
                    'Unable to check existing events before seeding. Please try again.'
            );
        } finally {
            setSeedingDemo(false);
        }
    };
    // TEMPORARY DEMO SEED END

    return (
        <div className="eh-page">
            <section className="eh-dashboard-banner">
                <div className="eh-container eh-dashboard-banner-inner">
                    <div>
                        <span className="eh-hero-eyebrow">Organizer Workspace</span>
                        <h1>Welcome, {user?.name || 'Organizer'}</h1>
                        <p>
                            Monitor ticket sales, update event details, and manage
                            attendee capacity.
                        </p>
                    </div>

                    <div className="eh-dashboard-cta-group">
                        {/* TEMPORARY DEMO SEED START: Remove this button block after seeding */}
                        {user?.role === 'organizer' && (
                            <button
                                type="button"
                                className="eh-btn eh-btn-outline-light"
                                onClick={handleAddDemoEvents}
                                disabled={seedingDemo}
                            >
                                {seedingDemo ? (
                                    <>
                                        <Loader2
                                            size={17}
                                            className="eh-spin"
                                            aria-hidden="true"
                                        />
                                        <span>
                                            Adding Demo Events ({seedProgress.completed}/
                                            {seedProgress.total})...
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <Sparkles size={17} aria-hidden="true" />
                                        <span>Add 6 Demo Events</span>
                                    </>
                                )}
                            </button>
                        )}
                        {/* TEMPORARY DEMO SEED END */}
                        <Link to="/verify-ticket" className="eh-btn eh-btn-outline-light">
                            <QrCode size={17} aria-hidden="true" />
                            <span>Verify Ticket</span>
                        </Link>
                        <Link to="/attendees" className="eh-btn eh-btn-outline-light">
                            <Users size={17} aria-hidden="true" />
                            <span>Attendees</span>
                        </Link>
                        <Link to="/create-event" className="eh-btn eh-btn-light">
                            <PlusCircle size={17} aria-hidden="true" />
                            <span>Create Event</span>
                        </Link>
                    </div>
                </div>
            </section>

            <section className="eh-container eh-section">
                <div className="eh-stats-grid">
                    <StatCard
                        icon={CalendarDays}
                        label="Total Events"
                        value={stats.totalEvents}
                        hint="Events created under your account"
                    />
                    <StatCard
                        icon={Ticket}
                        label="Tickets Sold"
                        value={stats.totalSold.toLocaleString('en-IN')}
                        hint={
                            serverStats && typeof serverStats.totalBookings === 'number'
                                ? `Across ${serverStats.totalBookings} confirmed booking(s)`
                                : 'Calculated from booked inventory'
                        }
                    />
                    <StatCard
                        icon={Users}
                        label="Available Tickets"
                        value={stats.totalAvailable.toLocaleString('en-IN')}
                        hint="Remaining capacity across events"
                    />
                    <StatCard
                        icon={IndianRupee}
                        label="Gross Ticket Sales"
                        value={formatCurrency(stats.totalRevenue)}
                        hint={
                            stats.usingServerStats
                                ? 'Confirmed bookings revenue'
                                : 'Derived from sold tickets × ticket price'
                        }
                    />
                </div>

                {notice && (
                    <div className="eh-inline-alert success eh-mb-24" role="status">
                        <CheckCircle2 size={18} aria-hidden="true" />
                        <div>
                            <p>{notice}</p>
                            {seedCompleted && (
                                <Link to="/events">View on Explore Events</Link>
                            )}
                        </div>
                    </div>
                )}

                {seedError && (
                    <div className="eh-inline-alert error eh-mb-24" role="alert">
                        <AlertCircle size={18} aria-hidden="true" />
                        <p>{seedError}</p>
                    </div>
                )}

                <div className="eh-dashboard-toolbar">
                    <div>
                        <h2>Your Events</h2>
                        <p className="eh-muted">
                            Edit details, view attendees, or remove cancelled listings.
                        </p>
                    </div>

                    <div className="eh-tabs-bar eh-mb-0" role="tablist" aria-label="Event schedule filter">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'all'}
                            className={`eh-filter-tab ${tab === 'all' ? 'active' : ''}`}
                            onClick={() => setTab('all')}
                        >
                            All ({events.length})
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'upcoming'}
                            className={`eh-filter-tab ${tab === 'upcoming' ? 'active' : ''}`}
                            onClick={() => setTab('upcoming')}
                        >
                            Upcoming
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'past'}
                            className={`eh-filter-tab ${tab === 'past' ? 'active' : ''}`}
                            onClick={() => setTab('past')}
                        >
                            Past
                        </button>
                    </div>
                </div>

                {loading ? (
                    <LoadingSkeleton variant="table" count={4} />
                ) : error ? (
                    <ErrorMessage
                        title="Could not load organizer events"
                        message={error}
                        onRetry={loadOrganizerEvents}
                    />
                ) : filteredEvents.length > 0 ? (
                    <div className="eh-table-card">
                        <div className="eh-table-scroll">
                            <table className="eh-table">
                                <thead>
                                    <tr>
                                        <th>Event</th>
                                        <th>Schedule &amp; Venue</th>
                                        <th className="eh-num-col">Price</th>
                                        <th className="eh-num-col">Sold / Total</th>
                                        <th className="eh-num-col">Available</th>
                                        <th className="eh-actions-col">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredEvents.map((event) => {
                                        const total = Number(event.totalTickets || 0);
                                        const avail = Number(event.availableTickets || 0);
                                        const sold = Math.max(0, total - avail);

                                        return (
                                            <tr key={event._id}>
                                                <td>
                                                    <div className="eh-table-event">
                                                        <img
                                                            src={getEventImage(event)}
                                                            alt={event.title}
                                                            referrerPolicy="no-referrer"
                                                        />
                                                        <div>
                                                            <Link
                                                                to={`/events/${event._id}`}
                                                                className="eh-table-title"
                                                            >
                                                                {event.title}
                                                            </Link>
                                                            <span className="eh-table-sub">
                                                                {event.category}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <div className="eh-table-sched">
                                                        <span>
                                                            {formatEventDate(event.date)}
                                                            {event.time ? ` · ${event.time}` : ''}
                                                        </span>
                                                        <span className="eh-table-sub">
                                                            {event.venue}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="eh-num-col eh-tabular">
                                                    {formatCurrency(event.price)}
                                                </td>
                                                <td className="eh-num-col eh-tabular">
                                                    {sold} / {total}
                                                </td>
                                                <td className="eh-num-col eh-tabular">
                                                    {avail}
                                                </td>
                                                <td className="eh-actions-col">
                                                    <div className="eh-row-actions">
                                                        <Link
                                                            to={`/edit-event/${event._id}`}
                                                            className="eh-btn eh-btn-outline eh-btn-xs"
                                                        >
                                                            <Edit3 size={14} aria-hidden="true" />
                                                            <span>Edit</span>
                                                        </Link>
                                                        <Link
                                                            to={`/organizer-dashboard/attendees/${event._id}`}
                                                            className="eh-btn eh-btn-outline eh-btn-xs"
                                                        >
                                                            <Users size={14} aria-hidden="true" />
                                                            <span>Attendees</span>
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            className="eh-btn eh-btn-danger-soft eh-btn-xs"
                                                            onClick={() => setEventToDelete(event)}
                                                        >
                                                            <Trash2 size={14} aria-hidden="true" />
                                                            <span>Delete</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : (
                    <EmptyState
                        icon={CalendarDays}
                        title={
                            events.length === 0
                                ? 'No events created yet'
                                : `No ${tab} events`
                        }
                        description={
                            events.length === 0
                                ? 'Create your first event to start publishing tickets on EventHub.'
                                : 'Try switching between All, Upcoming, and Past event tabs.'
                        }
                        actionLabel="Create Your First Event"
                        actionTo="/create-event"
                    />
                )}
            </section>

            <ConfirmationModal
                isOpen={Boolean(eventToDelete)}
                title="Delete this event?"
                description={`Are you sure you want to permanently delete "${
                    eventToDelete?.title || ''
                }"? This action cannot be undone.`}
                confirmLabel="Delete Event"
                cancelLabel="Keep Event"
                loading={deleting}
                onConfirm={handleConfirmDelete}
                onCancel={() => setEventToDelete(null)}
            />
        </div>
    );
}

export default OrganizerDashboard;
