function StatCard({ icon: IconComponent, label, value, hint }) {
    return (
        <div className="eh-stat-card">
            <div className="eh-stat-top">
                <span className="eh-stat-label">{label}</span>
                {IconComponent && (
                    <span className="eh-stat-icon" aria-hidden="true">
                        <IconComponent size={18} />
                    </span>
                )}
            </div>
            <div className="eh-stat-value eh-tabular">{value}</div>
            {hint && <p className="eh-stat-hint">{hint}</p>}
        </div>
    );
}

export default StatCard;
