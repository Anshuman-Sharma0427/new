import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarDays } from 'lucide-react';

function CategoryCard({ category }) {
    const [imgError, setImgError] = useState(false);

    return (
        <Link
            to={`/events?category=${encodeURIComponent(category.name)}`}
            className="eh-category-card"
        >
            <div className="eh-category-media">
                {!imgError ? (
                    <img
                        src={category.image}
                        alt={`${category.name} events`}
                        referrerPolicy="no-referrer"
                        onError={() => setImgError(true)}
                    />
                ) : (
                    <div className="eh-img-fallback" aria-hidden="true">
                        <CalendarDays size={32} />
                    </div>
                )}
                <div className="eh-category-scrim" aria-hidden="true" />
            </div>

            <div className="eh-category-overlay">
                <div>
                    <h3>{category.name}</h3>
                    <p>{category.subtitle}</p>
                </div>
                <span className="eh-category-arrow" aria-hidden="true">
                    <ArrowUpRight size={18} />
                </span>
            </div>
        </Link>
    );
}

export default CategoryCard;
