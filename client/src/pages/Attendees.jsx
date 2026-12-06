import { useContext, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Info, Search, Users } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { fetchEventAttendees, fetchEvents } from '../services/api';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

function Attendees() {
    const { eventId } = useParams();
    const navigate = useNavigate();
    const { user } = useContext(AuthContext);
    const currentUserId = user?.id || user?._id;

    const [myEvents, setMyEvents] = useState([]);
    const [manualEventId, setManualEventId] = useState('');
    const [attendees, setAttendees] = useState([]);

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const [loadingEvents, setLoadingEvents] = useState(true);
    const [loadingAttendees, setLoadingAttendees] = useState(false);
    const [eventsError, setEventsError] = useState('');
    const [attendeesError, setAttendeesError] = useState('');
    const [endpointMissing, setEndpointMissing] = useState(false);

    const selectedEventId = eventId || manualEventId || (myEvents[0]?._id ?? '');

    useEffect(() => {
        let isMounted = true;
        const loadEvents = async () => {
            try {
                const response = await fetchEvents();
                const list = Array.isArray(response.data) ? response.data : [];
                const mine = list.filter((ev) => {
                    const orgId = ev.organizer?._id || ev.organizer;
                    return (
                        orgId &&
                        currentUserId &&
                        orgId.toString() === currentUserId.toString()
                    );
                });
                if (isMounted) {
                    setMyEvents(mine);
                    setEventsError('');
                }
            } catch (err) {
                if (isMounted) {
                    setEventsError(
                        err.response?.data?.message ||
                            'Unable to load your organizer events.'
                    );
                }
            } finally {
                if (isMounted) setLoadingEvents(false);
            }
        };
        loadEvents();
        return () => {
            isMounted = false;
        };
    }, [currentUserId]);

    useEffect(() => {
        if (!selectedEventId) {
            return;
        }

        let isMounted = true;
        const loadAttendees = async () => {
            try {
                const response = await fetchEventAttendees(selectedEventId);
                if (isMounted) {
                    setAttendees(Array.isArray(response.data) ? response.data : []);
                    setAttendeesError('');
                    setEndpointMissing(false);
                }
            } catch (err) {
                if (!isMounted) return;
                const status = err.response?.status;
                if (status === 404 || status === 501) {
                    setEndpointMissing(true);
                    setAttendees([]);
                } else {
                    setAttendeesError(
                        err.response?.data?.message ||
                            'Unable to fetch attendee records.'
                    );
                }
            } finally {
                if (isMounted) setLoadingAttendees(false);
            }
        };

        loadAttendees();
        return () => {
            isMounted = false;
        };
    }, [selectedEventId]);

    const selectedEvent = useMemo(
        () => myEvents.find((ev) => ev._id === selectedEventId) || null,
        [myEvents, selectedEventId]
    );

    const filteredAttendees = useMemo(() => {
        const q = search.trim().toLowerCase();
        return attendees.filter((row) => {
            const name = (row.user?.name || row.attendeeName || '').toLowerCase();
            const email = (row.user?.email || row.attendeeEmail || '').toLowerCase();
            const code = (row.ticketCode || '').toLowerCase();
            const matchesSearch =
                !q || name.includes(q) || email.includes(q) || code.includes(q);
            const matchesStatus =
                statusFilter === 'all' || row.status === statusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [attendees, search, statusFilter]);

    const handleSelectEvent = (nextId) => {
        setManualEventId(nextId);
        navigate(`/organizer-dashboard/attendees/${nextId}`, { replace: true });
    };

    return (
        <div className="eh-page">
            <section className="eh-page-banner eh-page-banner-compact">
                <div className="eh-container">
                    <Link to="/organizer-dashboard" className="eh-back-link-light">
                        <ArrowLeft size={16} aria-hidden="true" />
                        <span>Back to Organizer Dashboard</span>
                    </Link>
                    <span className="eh-hero-eyebrow">Organizer Roster</span>
                    <h1>Attendee Management</h1>
                    <p>
                        Review confirmed ticket holders, ticket quantities, and check-in
                        codes for events you organize.
                    </p>
                </div>
            </section>

            <section className="eh-container eh-section">
                {loadingEvents ? (
                    <LoadingSkeleton variant="table" count={4} />
                ) : eventsError ? (
                    <ErrorMessage title="Unable to load events" message={eventsError} />
                ) : myEvents.length === 0 ? (
                    <EmptyState
                        icon={Users}
                        title="No events to display attendees for"
                        description="Create an event first so attendees can register and book tickets."
                        actionLabel="Create Event"
                        actionTo="/create-event"
                    />
                ) : (
                    <>
                        <div className="eh-attendees-toolbar">
                            <div className="eh-filter-field">
                                <label htmlFor="att-event-select">Select Event</label>
                                <select
                                    id="att-event-select"
                                    value={selectedEventId}
                                    onChange={(e) => handleSelectEvent(e.target.value)}
                                >
                                    {myEvents.map((ev) => (
                                        <option key={ev._id} value={ev._id}>
                                            {ev.title}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="eh-filter-field eh-grow">
                                <label htmlFor="att-search">Search Attendees</label>
                                <div className="eh-inline-input">
                                    <Search size={16} aria-hidden="true" />
                                    <input
                                        id="att-search"
                                        type="text"
                                        placeholder="Name, email, or ticket code..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="eh-filter-field">
                                <label htmlFor="att-status">Status</label>
                                <select
                                    id="att-status"
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                >
                                    <option value="all">All Statuses</option>
                                    <option value="confirmed">Confirmed</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </div>
                        </div>

                        {endpointMissing && (
                            <div className="eh-integration-notice" role="status">
                                <Info size={20} aria-hidden="true" />
                                <div>
                                    <strong>Backend Endpoint Required: GET /api/bookings/event/:eventId</strong>
                                    <p>
                                        This organizer attendee view is wired to call{' '}
                                        <code className="eh-mono">
                                            GET /api/bookings/event/{selectedEventId}
                                        </code>{' '}
                                        with organizer authorization. Add that route to{' '}
                                        <code className="eh-mono">
                                            server/routes/bookingRoutes.js
                                        </code>{' '}
                                        to populate live attendee records here.
                                    </p>
                                </div>
                            </div>
                        )}

                        {loadingAttendees ? (
                            <LoadingSkeleton variant="table" count={5} />
                        ) : attendeesError ? (
                            <ErrorMessage
                                title="Could not load attendees"
                                message={attendeesError}
                            />
                        ) : filteredAttendees.length > 0 ? (
                            <div className="eh-table-card">
                                <div className="eh-table-scroll">
                                    <table className="eh-table">
                                        <thead>
                                            <tr>
                                                <th>Attendee Name</th>
                                                <th>Email</th>
                                                <th>Event</th>
                                                <th className="eh-num-col">Tickets</th>
                                                <th>Status</th>
                                                <th>Ticket Code</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredAttendees.map((booking) => (
                                                <tr key={booking._id}>
                                                    <td>
                                                        <strong>
                                                            {booking.user?.name ||
                                                                booking.attendeeName ||
                                                                'Attendee'}
                                                        </strong>
                                                    </td>
                                                    <td>
                                                        {booking.user?.email ||
                                                            booking.attendeeEmail ||
                                                            '—'}
                                                    </td>
                                                    <td>
                                                        {booking.event?.title ||
                                                            selectedEvent?.title ||
                                                            '—'}
                                                    </td>
                                                    <td className="eh-num-col eh-tabular">
                                                        {booking.tickets}
                                                    </td>
                                                    <td>
                                                        <span
                                                            className={`eh-status-text ${booking.status}`}
                                                        >
                                                            {booking.status}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        <code className="eh-mono">
                                                            {booking.ticketCode}
                                                        </code>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ) : (
                            !endpointMissing && (
                                <EmptyState
                                    icon={Users}
                                    title="No attendees found"
                                    description="No matching bookings were returned for this event yet."
                                />
                            )
                        )}
                    </>
                )}
            </section>
        </div>
    );
}

export default Attendees;
