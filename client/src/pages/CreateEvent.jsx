
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    CalendarDays,
    Clock,
    MapPin,
    Ticket,
    PlusCircle
} from 'lucide-react';

import API from '../services/api';

function CreateEvent() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        title: '',
        description: '',
        category: '',
        date: '',
        time: '',
        venue: '',
        price: '',
        totalTickets: ''
    });

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (Number(formData.price) < 0) {
            setError('Ticket price cannot be negative.');
            return;
        }

        if (Number(formData.totalTickets) < 1) {
            setError('At least one ticket must be available.');
            return;
        }

        setLoading(true);

        try {
            await API.post('/events', {
                ...formData,
                price: Number(formData.price),
                totalTickets: Number(formData.totalTickets),
                availableTickets: Number(formData.totalTickets)
            });

            alert('Event created successfully!');
            navigate('/organizer-dashboard');
        } catch (error) {
            setError(
                error.response?.data?.message || 'Unable to create event.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="create-event-page">

            <section className="create-event-header">
                <span>ORGANIZER WORKSPACE</span>
                <h1>Create Your Event</h1>
                <p>Share your experience with people and bring your event to life.</p>
            </section>

            <div className="create-event-content">

                <form className="create-event-form" onSubmit={handleSubmit}>

                    <div className="form-section-heading">
                        <CalendarDays size={23} />
                        <div>
                            <h2>Event Information</h2>
                            <p>Tell people what your event is about.</p>
                        </div>
                    </div>

                    <label>Event Title</label>
                    <input
                        name="title"
                        placeholder="Enter event title"
                        value={formData.title}
                        onChange={handleChange}
                        required
                    />

                    <label>Description</label>
                    <textarea
                        name="description"
                        placeholder="Describe your event..."
                        value={formData.description}
                        onChange={handleChange}
                        rows="5"
                        required
                    />

                    <label>Event Category</label>
                    <select
                        name="category"
                        value={formData.category}
                        onChange={handleChange}
                        required
                    >
                        <option value="">Select Category</option>
                        <option value="Music">Music</option>
                        <option value="Sports">Sports</option>
                        <option value="Technology">Technology</option>
                        <option value="Education">Education</option>
                        <option value="Business">Business</option>
                        <option value="Entertainment">Entertainment</option>
                    </select>

                    <div className="form-divider"></div>

                    <div className="form-section-heading">
                        <MapPin size={23} />
                        <div>
                            <h2>Date and Location</h2>
                            <p>Where and when will your event happen?</p>
                        </div>
                    </div>

                    <div className="form-two-columns">
                        <div>
                            <label>Event Date</label>
                            <input
                                type="date"
                                name="date"
                                min={new Date().toLocaleDateString('en-CA')}
                                value={formData.date}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div>
                            <label>Event Time</label>
                            <input
                                type="time"
                                name="time"
                                value={formData.time}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    <label>Event Venue</label>
                    <input
                        name="venue"
                        placeholder="Enter event location"
                        value={formData.venue}
                        onChange={handleChange}
                        required
                    />

                    <div className="form-divider"></div>

                    <div className="form-section-heading">
                        <Ticket size={23} />
                        <div>
                            <h2>Ticket Details</h2>
                            <p>Set your ticket price and availability.</p>
                        </div>
                    </div>

                    <div className="form-two-columns">
                        <div>
                            <label>Ticket Price (₹)</label>
                            <input
                                type="number"
                                name="price"
                                placeholder="Enter price"
                                min="0"
                                value={formData.price}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div>
                            <label>Total Tickets</label>
                            <input
                                type="number"
                                name="totalTickets"
                                placeholder="Enter quantity"
                                min="1"
                                value={formData.totalTickets}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    {error && (
                        <p className="create-event-error">{error}</p>
                    )}

                    <button
                        type="submit"
                        className="submit-event-btn"
                        disabled={loading}
                    >
                        <PlusCircle size={19} />
                        {loading ? 'Creating Event...' : 'Create Event'}
                    </button>

                </form>
            </div>
        </div>
    );
}

export default CreateEvent;
