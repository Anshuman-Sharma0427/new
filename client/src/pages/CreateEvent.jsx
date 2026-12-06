import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
    ArrowLeft,
    CalendarDays,
    CheckCircle2,
    Image as ImageIcon,
    MapPin,
    PlusCircle,
    Save,
    Ticket
} from 'lucide-react';
import {
    createEvent,
    fetchEventById,
    updateEvent
} from '../services/api';
import { CATEGORIES, getCategoryImage } from '../utils/eventImages';
import LoadingSkeleton from '../components/LoadingSkeleton';
import ErrorMessage from '../components/ErrorMessage';

function CreateEvent() {
    const { id } = useParams();
    const isEditMode = Boolean(id);
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        title: '',
        description: '',
        category: '',
        date: '',
        time: '',
        venue: '',
        price: '',
        totalTickets: '',
        image: ''
    });

    const [originalEvent, setOriginalEvent] = useState(null);
    const [loadingInitial, setLoadingInitial] = useState(isEditMode);
    const [loadError, setLoadError] = useState('');

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        if (!isEditMode) return;
        let isMounted = true;

        const loadEventForEdit = async () => {
            setLoadingInitial(true);
            setLoadError('');
            try {
                const response = await fetchEventById(id);
                const ev = response.data;
                if (!ev || !ev._id) {
                    if (isMounted) setLoadError('Event not found.');
                    return;
                }
                if (isMounted) {
                    setOriginalEvent(ev);
                    setFormData({
                        title: ev.title || '',
                        description: ev.description || '',
                        category: ev.category || '',
                        date: ev.date ? new Date(ev.date).toISOString().slice(0, 10) : '',
                        time: ev.time || '',
                        venue: ev.venue || '',
                        price: ev.price ?? '',
                        totalTickets: ev.totalTickets ?? '',
                        image: ev.image || ev.coverImage || ''
                    });
                }
            } catch (err) {
                if (isMounted) {
                    setLoadError(
                        err.response?.data?.message ||
                            'Unable to load event details for editing.'
                    );
                }
            } finally {
                if (isMounted) setLoadingInitial(false);
            }
        };

        loadEventForEdit();
        return () => {
            isMounted = false;
        };
    }, [id, isEditMode]);

    const handleChange = (e) => {
        setError('');
        setSuccess('');
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const todayStr = new Date().toLocaleDateString('en-CA');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (!formData.title.trim()) {
            setError('Please enter an event title.');
            return;
        }
        if (!formData.description.trim()) {
            setError('Please provide an event description.');
            return;
        }
        if (!formData.category) {
            setError('Please select an event category.');
            return;
        }
        if (!formData.date) {
            setError('Please choose an event date.');
            return;
        }
        if (!isEditMode && formData.date < todayStr) {
            setError('Event date cannot be in the past.');
            return;
        }
        if (!formData.time) {
            setError('Please specify an event start time.');
            return;
        }
        if (!formData.venue.trim()) {
            setError('Please enter the event venue.');
            return;
        }

        const priceNum = Number(formData.price);
        if (Number.isNaN(priceNum) || priceNum < 0) {
            setError('Ticket price must be zero or greater.');
            return;
        }

        const totalNum = Number(formData.totalTickets);
        if (!Number.isInteger(totalNum) || totalNum < 1) {
            setError('Total ticket quantity must be a whole number greater than zero.');
            return;
        }

        const payload = {
            title: formData.title.trim(),
            description: formData.description.trim(),
            category: formData.category,
            date: formData.date,
            time: formData.time,
            venue: formData.venue.trim(),
            price: priceNum,
            totalTickets: totalNum
        };

        if (isEditMode) {
            payload.image = formData.image.trim();
        } else if (formData.image.trim()) {
            payload.image = formData.image.trim();
        }

        if (isEditMode && originalEvent) {
            const soldTickets = Math.max(
                0,
                Number(originalEvent.totalTickets || 0) -
                    Number(originalEvent.availableTickets || 0)
            );
            if (totalNum < soldTickets) {
                setError(
                    `Total tickets cannot be less than the ${soldTickets} tickets already sold.`
                );
                return;
            }
            payload.availableTickets = totalNum - soldTickets;
        } else {
            payload.availableTickets = totalNum;
        }

        setSubmitting(true);
        try {
            if (isEditMode) {
                await updateEvent(id, payload);
                setSuccess('Event updated successfully. Redirecting to dashboard...');
            } else {
                await createEvent(payload);
                setSuccess('Event created successfully. Redirecting to dashboard...');
            }
            setTimeout(() => {
                navigate('/organizer-dashboard');
            }, 800);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    `Unable to ${isEditMode ? 'update' : 'create'} event.`
            );
        } finally {
            setSubmitting(false);
        }
    };

    const previewImage = formData.image.trim() || getCategoryImage(formData.category);

    return (
        <div className="eh-page">
            <section className="eh-page-banner eh-page-banner-compact">
                <div className="eh-container">
                    <Link to="/organizer-dashboard" className="eh-back-link-light">
                        <ArrowLeft size={16} aria-hidden="true" />
                        <span>Back to Organizer Dashboard</span>
                    </Link>
                    <span className="eh-hero-eyebrow">Organizer Workspace</span>
                    <h1>{isEditMode ? 'Edit Event' : 'Create New Event'}</h1>
                    <p>
                        {isEditMode
                            ? 'Update your event schedule, venue, pricing, or ticket inventory.'
                            : 'Publish a new experience and start selling tickets on EventHub.'}
                    </p>
                </div>
            </section>

            <section className="eh-container eh-section">
                {loadingInitial ? (
                    <LoadingSkeleton variant="details" />
                ) : loadError ? (
                    <ErrorMessage title="Unable to load event" message={loadError} />
                ) : (
                    <form className="eh-event-form" onSubmit={handleSubmit} noValidate>
                        <div className="eh-form-section">
                            <div className="eh-form-head">
                                <CalendarDays size={20} aria-hidden="true" />
                                <div>
                                    <h2>Event Details</h2>
                                    <p>Core title, description, and category classification.</p>
                                </div>
                            </div>

                            <div className="eh-field">
                                <label htmlFor="ev-title">Event Title</label>
                                <input
                                    id="ev-title"
                                    name="title"
                                    placeholder="e.g., Indie Soundwave Live 2026"
                                    value={formData.title}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <div className="eh-field">
                                <label htmlFor="ev-description">Description</label>
                                <textarea
                                    id="ev-description"
                                    name="description"
                                    rows={5}
                                    placeholder="Describe the agenda, speakers, lineup, and what attendees can expect..."
                                    value={formData.description}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            <div className="eh-field">
                                <label htmlFor="ev-category">Category</label>
                                <select
                                    id="ev-category"
                                    name="category"
                                    value={formData.category}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="">Select Category</option>
                                    {CATEGORIES.map((cat) => (
                                        <option key={cat.name} value={cat.name}>
                                            {cat.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="eh-divider" />

                        <div className="eh-form-section">
                            <div className="eh-form-head">
                                <MapPin size={20} aria-hidden="true" />
                                <div>
                                    <h2>Date &amp; Location</h2>
                                    <p>When and where attendees should arrive.</p>
                                </div>
                            </div>

                            <div className="eh-form-row-2">
                                <div className="eh-field">
                                    <label htmlFor="ev-date">Event Date</label>
                                    <input
                                        id="ev-date"
                                        type="date"
                                        name="date"
                                        min={isEditMode ? undefined : todayStr}
                                        value={formData.date}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>

                                <div className="eh-field">
                                    <label htmlFor="ev-time">Event Time</label>
                                    <input
                                        id="ev-time"
                                        type="time"
                                        name="time"
                                        value={formData.time}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="eh-field">
                                <label htmlFor="ev-venue">Venue</label>
                                <input
                                    id="ev-venue"
                                    name="venue"
                                    placeholder="e.g., Phoenix Marketcity Arena, Bengaluru"
                                    value={formData.venue}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>

                        <div className="eh-divider" />

                        <div className="eh-form-section">
                            <div className="eh-form-head">
                                <Ticket size={20} aria-hidden="true" />
                                <div>
                                    <h2>Pricing &amp; Inventory</h2>
                                    <p>Set ticket pricing and maximum attendee capacity.</p>
                                </div>
                            </div>

                            <div className="eh-form-row-2">
                                <div className="eh-field">
                                    <label htmlFor="ev-price">Ticket Price (₹)</label>
                                    <input
                                        id="ev-price"
                                        type="number"
                                        name="price"
                                        min="0"
                                        placeholder="0 for free entry"
                                        value={formData.price}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>

                                <div className="eh-field">
                                    <label htmlFor="ev-tickets">Total Tickets</label>
                                    <input
                                        id="ev-tickets"
                                        type="number"
                                        name="totalTickets"
                                        min="1"
                                        placeholder="e.g., 250"
                                        value={formData.totalTickets}
                                        onChange={handleChange}
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="eh-divider" />

                        <div className="eh-form-section">
                            <div className="eh-form-head">
                                <ImageIcon size={20} aria-hidden="true" />
                                <div>
                                    <h2>Cover Visual</h2>
                                    <p>
                                        Optional image URL (category photography is used
                                        automatically when omitted or until backend image
                                        storage is enabled).
                                    </p>
                                </div>
                            </div>

                            <div className="eh-field">
                                <label htmlFor="ev-image">Cover Image URL (Optional)</label>
                                <input
                                    id="ev-image"
                                    type="url"
                                    name="image"
                                    placeholder="https://..."
                                    value={formData.image}
                                    onChange={handleChange}
                                />
                            </div>

                            <div className="eh-cover-preview">
                                <img
                                    src={previewImage}
                                    alt="Event cover preview"
                                    referrerPolicy="no-referrer"
                                />
                            </div>
                        </div>

                        {error && (
                            <p className="eh-form-error" role="alert">
                                {error}
                            </p>
                        )}

                        {success && (
                            <div className="eh-inline-alert success eh-mt-16" role="status">
                                <CheckCircle2 size={18} aria-hidden="true" />
                                <p>{success}</p>
                            </div>
                        )}

                        <div className="eh-form-submit-row">
                            <Link to="/organizer-dashboard" className="eh-btn eh-btn-ghost">
                                Cancel
                            </Link>
                            <button
                                type="submit"
                                className="eh-btn eh-btn-primary"
                                disabled={submitting}
                            >
                                {isEditMode ? (
                                    <Save size={17} aria-hidden="true" />
                                ) : (
                                    <PlusCircle size={17} aria-hidden="true" />
                                )}
                                <span>
                                    {submitting
                                        ? isEditMode
                                            ? 'Saving Changes...'
                                            : 'Publishing Event...'
                                        : isEditMode
                                          ? 'Save Changes'
                                          : 'Publish Event'}
                                </span>
                            </button>
                        </div>
                    </form>
                )}
            </section>
        </div>
    );
}

export default CreateEvent;
