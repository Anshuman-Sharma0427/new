import { useContext, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { CalendarDays, LogOut, Menu, X } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

function Navbar() {
    const { user, token, logout } = useContext(AuthContext);
    const [menuOpen, setMenuOpen] = useState(false);
    const navigate = useNavigate();

    const handleLogout = () => {
        setMenuOpen(false);
        logout();
        navigate('/');
    };

    const closeMenu = () => setMenuOpen(false);

    return (
        <header className="eh-navbar-wrap">
            <div className="eh-container eh-navbar">
                <Link to="/" className="eh-brand" onClick={closeMenu}>
                    <CalendarDays size={24} aria-hidden="true" />
                    <span>
                        Event<span className="eh-brand-accent">Hub</span>
                    </span>
                </Link>

                <nav className="eh-nav-links" aria-label="Primary navigation">
                    <NavLink to="/" end onClick={closeMenu}>
                        Home
                    </NavLink>
                    <NavLink to="/events" onClick={closeMenu}>
                        Explore Events
                    </NavLink>
                    {user && (
                        <NavLink to="/my-bookings" onClick={closeMenu}>
                            My Bookings
                        </NavLink>
                    )}
                    {user?.role === 'organizer' && (
                        <NavLink to="/organizer-dashboard" onClick={closeMenu}>
                            Organizer Dashboard
                        </NavLink>
                    )}
                </nav>

                <div className="eh-nav-actions">
                    {user ? (
                        <>
                            <NotificationBell token={token} />
                            <span className="eh-nav-greeting">Hi, {user.name}</span>
                            <button
                                type="button"
                                className="eh-btn eh-btn-outline-light eh-btn-sm"
                                onClick={handleLogout}
                            >
                                <LogOut size={15} aria-hidden="true" />
                                <span>Logout</span>
                            </button>
                        </>
                    ) : (
                        <>
                            <Link to="/login" className="eh-nav-text-link">
                                Login
                            </Link>
                            <Link to="/signup" className="eh-btn eh-btn-primary eh-btn-sm">
                                Get Started
                            </Link>
                        </>
                    )}
                </div>

                <div className="eh-mobile-controls">
                    {user && <NotificationBell token={token} />}
                    <button
                        type="button"
                        className="eh-menu-toggle"
                        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                        aria-expanded={menuOpen}
                        onClick={() => setMenuOpen((prev) => !prev)}
                    >
                        {menuOpen ? <X size={22} /> : <Menu size={22} />}
                    </button>
                </div>
            </div>

            {menuOpen && (
                <div className="eh-mobile-drawer" role="navigation" aria-label="Mobile navigation">
                    <NavLink to="/" end onClick={closeMenu}>
                        Home
                    </NavLink>
                    <NavLink to="/events" onClick={closeMenu}>
                        Explore Events
                    </NavLink>
                    {user && (
                        <NavLink to="/my-bookings" onClick={closeMenu}>
                            My Bookings
                        </NavLink>
                    )}
                    {user?.role === 'organizer' && (
                        <>
                            <NavLink to="/organizer-dashboard" onClick={closeMenu}>
                                Organizer Dashboard
                            </NavLink>
                            <NavLink to="/verify-ticket" onClick={closeMenu}>
                                Verify Ticket
                            </NavLink>
                            <NavLink to="/attendees" onClick={closeMenu}>
                                Attendees
                            </NavLink>
                        </>
                    )}

                    <div className="eh-mobile-auth">
                        {user ? (
                            <>
                                <span className="eh-nav-greeting">Signed in as {user.name}</span>
                                <button
                                    type="button"
                                    className="eh-btn eh-btn-primary eh-btn-block"
                                    onClick={handleLogout}
                                >
                                    <LogOut size={16} aria-hidden="true" />
                                    <span>Logout</span>
                                </button>
                            </>
                        ) : (
                            <>
                                <Link
                                    to="/login"
                                    className="eh-btn eh-btn-outline-light eh-btn-block"
                                    onClick={closeMenu}
                                >
                                    Login
                                </Link>
                                <Link
                                    to="/signup"
                                    className="eh-btn eh-btn-primary eh-btn-block"
                                    onClick={closeMenu}
                                >
                                    Get Started
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            )}
        </header>
    );
}

export default Navbar;
