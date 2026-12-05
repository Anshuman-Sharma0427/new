
import { Link } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { CalendarDays, LogOut } from 'lucide-react';

function Navbar() {
    const { user, logout } = useContext(AuthContext);

    return (
        <nav className="main-navbar">
            <Link to="/" className="brand">
                <CalendarDays size={27} />
                <span>Event<span className="brand-highlight">Hub</span></span>
            </Link>

            <div className="nav-links">
                <Link to="/">Home</Link>
                <Link to="/events">Explore Events</Link>

                {user && (
                    <Link to="/my-bookings">My Bookings</Link>
                )}

                {user?.role === 'organizer' && (
                    <Link to="/organizer-dashboard">Dashboard</Link>
                )}
            </div>

            <div className="nav-actions">
                {user ? (
                    <>
                        <span className="nav-user">
                            Hi, {user.name}
                        </span>
                        <button className="logout-btn" onClick={logout}>
                            <LogOut size={16} />
                            Logout
                        </button>
                    </>
                ) : (
                    <>
                        <Link to="/login" className="nav-login">
                            Login
                        </Link>
                        <Link to="/signup" className="nav-signup">
                            Get Started
                        </Link>
                    </>
                )}
            </div>
        </nav>
    );
}

export default Navbar;
