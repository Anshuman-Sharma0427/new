
import { Link } from 'react-router-dom';
import {
    CalendarDays,
    Globe,
    Mail,
    Share2
} from 'lucide-react';

function Footer() {
    return (
        <footer className="main-footer">
            <div className="footer-content">

                <div className="footer-brand">
                    <Link to="/" className="footer-logo">
                        <CalendarDays size={26} />
                        Event<span>Hub</span>
                    </Link>

                    <p>
                        Discover amazing events, book your tickets
                        and create unforgettable memories.
                    </p>

                    <div className="footer-socials">
                        <Globe size={19} />
                        <Mail size={19} />
                        <Share2 size={19} />
                    </div>
                </div>

                <div className="footer-links">
                    <h3>Explore</h3>
                    <Link to="/">Home</Link>
                    <Link to="/events">Browse Events</Link>
                    <Link to="/signup">Join EventHub</Link>
                </div>

                <div className="footer-links">
                    <h3>Account</h3>
                    <Link to="/login">Login</Link>
                    <Link to="/signup">Sign Up</Link>
                    <Link to="/my-bookings">My Bookings</Link>
                </div>

            </div>

            <div className="footer-bottom">
                <p>© 2026 EventHub. All rights reserved.</p>
                <p>Made for unforgettable experiences.</p>
            </div>
        </footer>
    );
}

export default Footer;
