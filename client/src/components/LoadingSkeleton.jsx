function LoadingSkeleton({ variant = 'cards', count = 3 }) {
    if (variant === 'details') {
        return (
            <div className="eh-container eh-section" aria-busy="true" aria-label="Loading event details">
                <div className="eh-skeleton eh-skeleton-line short" style={{ marginBottom: 24 }} />
                <div className="eh-details-grid">
                    <div className="eh-details-main">
                        <div className="eh-skeleton eh-skeleton-hero" />
                        <div className="eh-details-body">
                            <div className="eh-skeleton eh-skeleton-title" />
                            <div className="eh-skeleton eh-skeleton-line" />
                            <div className="eh-skeleton eh-skeleton-line medium" />
                            <div className="eh-skeleton-info-grid">
                                <div className="eh-skeleton eh-skeleton-box" />
                                <div className="eh-skeleton eh-skeleton-box" />
                                <div className="eh-skeleton eh-skeleton-box" />
                                <div className="eh-skeleton eh-skeleton-box" />
                            </div>
                        </div>
                    </div>
                    <div className="eh-skeleton eh-skeleton-sidebar" />
                </div>
            </div>
        );
    }

    if (variant === 'table') {
        return (
            <div className="eh-skeleton-table" aria-busy="true" aria-label="Loading records">
                {Array.from({ length: count }).map((_, idx) => (
                    <div key={idx} className="eh-skeleton eh-skeleton-row" />
                ))}
            </div>
        );
    }

    return (
        <div className="eh-events-grid" aria-busy="true" aria-label="Loading events">
            {Array.from({ length: count }).map((_, idx) => (
                <div key={idx} className="eh-skeleton-card">
                    <div className="eh-skeleton eh-skeleton-thumb" />
                    <div className="eh-skeleton-card-body">
                        <div className="eh-skeleton eh-skeleton-line short" />
                        <div className="eh-skeleton eh-skeleton-title" />
                        <div className="eh-skeleton eh-skeleton-line" />
                        <div className="eh-skeleton eh-skeleton-line medium" />
                    </div>
                </div>
            ))}
        </div>
    );
}

export default LoadingSkeleton;
