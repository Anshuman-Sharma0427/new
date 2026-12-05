import { Link } from 'react-router-dom';
import {
    ArrowRight,
    CalendarDays,
    Music,
    Trophy,
    Laptop,
    GraduationCap
} from 'lucide-react';

function Home() {
    return (
        <div className="home-page">

            <section className="hero">
                <div className="hero-content">
                    <span className="hero-tag">
                        YOUR WORLD OF EXPERIENCES
                    </span>

                    <h1>
                        Discover Events.
                        <br />
                        <span>Make Memories.</span>
                    </h1>

                    <p>
                        Find amazing events happening around you.
                        Book your tickets and be part of unforgettable
                        experiences.
                    </p>

                    <div className="hero-buttons">
                        <Link to="/events" className="btn-primary">
                            Explore Events <ArrowRight size={18} />
                        </Link>

                        <Link to="/signup" className="btn-secondary">
                            Get Started
                        </Link>
                    </div>
                </div>

                <div className="hero-visual">
                    <div className="hero-visual-card">
                        <CalendarDays size={65} />
                        <h2>Experience More</h2>
                        <p>Discover. Connect. Celebrate.</p>
                    </div>
                </div>
            </section>

            <section className="categories-section">
                <div className="section-heading">
                    <div>
                        <span className="section-tag">EXPLORE</span>
                        <h2>Browse Categories</h2>
                    </div>

                    <Link to="/events">
                        View all events <ArrowRight size={17} />
                    </Link>
                </div>

                <div className="category-grid">
                    <Link to="/events" className="category-card">
                        <Music size={30} />
                        <h3>Music</h3>
                        <p>Concerts and festivals</p>
                    </Link>

                    <Link to="/events" className="category-card">
                        <Trophy size={30} />
                        <h3>Sports</h3>
                        <p>Games and tournaments</p>
                    </Link>

                    <Link to="/events" className="category-card">
                        <Laptop size={30} />
                        <h3>Technology</h3>
                        <p>Tech talks and workshops</p>
                    </Link>

                    <Link to="/events" className="category-card">
                        <GraduationCap size={30} />
                        <h3>Education</h3>
                        <p>Learning and conferences</p>
                    </Link>
                </div>
            </section>

            <section className="home-cta">
                <h2>Have an event to organize?</h2>
                <p>
                    Bring people together. Create your event and
                    start selling tickets with EventHub.
                </p>
                <Link to="/signup" className="btn-primary">
                    Join EventHub <ArrowRight size={18} />
                </Link>
            </section>

        </div>
    );
}

export default Home;