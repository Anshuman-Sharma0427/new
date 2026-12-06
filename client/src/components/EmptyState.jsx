import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';

function EmptyState({
    icon: IconComponent = CalendarDays,
    title = 'Nothing here yet',
    description = 'Check back soon or adjust your filters.',
    actionLabel,
    actionTo,
    onAction
}) {
    return (
        <div className="eh-empty-state">
            <div className="eh-empty-icon" aria-hidden="true">
                <IconComponent size={28} />
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
            {actionLabel && actionTo && (
                <Link to={actionTo} className="eh-btn eh-btn-primary">
                    {actionLabel}
                </Link>
            )}
            {actionLabel && !actionTo && onAction && (
                <button type="button" className="eh-btn eh-btn-primary" onClick={onAction}>
                    {actionLabel}
                </button>
            )}
        </div>
    );
}

export default EmptyState;
