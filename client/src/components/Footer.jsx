import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';

function Footer() {
    return (
        <footer className="eh-footer">
            <div className="eh-container eh-footer-grid">
                <div className="eh-footer-brand">
                    <Link to="/" className="eh-brand">
                        <CalendarDays size={24} aria-hidden="true" />
                        <span>
                            Event<span className="eh-brand-accent">Hub</span>
                        </span>
                    </Link>
                    <p>
                        Discover curated concerts, conferences, sports events, and local
                        workshops. Reserve tickets seamlessly with instant confirmation.
                    </p>
                </div>

                <div className="eh-footer-col">
                    <h3>Discover</h3>
                    <Link to="/">Home</Link>
                    <Link to="/events">Explore Events</Link>
                    <Link to="/events?category=Music">Music &amp; Concerts</Link>
                    <Link to="/events?category=Technology">Tech Summits</Link>
                </div>

                <div className="eh-footer-col">
                    <h3>Organizers</h3>
                    <Link to="/signup">Create Organizer Account</Link>
                    <Link to="/organizer-dashboard">Organizer Dashboard</Link>
                    <Link to="/create-event">Host an Event</Link>
                    <Link to="/attendees">Attendee Management</Link>
                    <Link to="/verify-ticket">Ticket Verification</Link>
                </div>

                <div className="eh-footer-col">
                    <h3>Account</h3>
                    <Link to="/login">Login</Link>
                    <Link to="/signup">Sign Up</Link>
                    <Link to="/my-bookings">My Bookings</Link>
                </div>
            </div>

            <div className="eh-container eh-footer-bottom">
                <p>© 2026 EventHub. Event Management &amp; Ticket Booking System.</p>
                <p>Built for live experiences.</p>
            </div>
        </footer>
    );
}

export default Footer;
