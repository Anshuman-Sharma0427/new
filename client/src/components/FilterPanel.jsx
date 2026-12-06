import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { CATEGORIES } from '../utils/eventImages';

function FilterPanel({
    category,
    onCategoryChange,
    dateFilter,
    onDateFilterChange,
    customDate,
    onCustomDateChange,
    minPrice,
    onMinPriceChange,
    maxPrice,
    onMaxPriceChange,
    sortBy,
    onSortByChange,
    hasActiveFilters,
    onReset
}) {
    return (
        <div className="eh-filter-panel">
            <div className="eh-category-tabs" role="tablist" aria-label="Filter by category">
                <button
                    type="button"
                    role="tab"
                    aria-selected={category === ''}
                    className={`eh-filter-tab ${category === '' ? 'active' : ''}`}
                    onClick={() => onCategoryChange('')}
                >
                    All Events
                </button>
                {CATEGORIES.map((cat) => (
                    <button
                        key={cat.name}
                        type="button"
                        role="tab"
                        aria-selected={category === cat.name}
                        className={`eh-filter-tab ${category === cat.name ? 'active' : ''}`}
                        onClick={() => onCategoryChange(cat.name)}
                    >
                        {cat.name}
                    </button>
                ))}
            </div>

            <div className="eh-filter-controls">
                <div className="eh-filter-field">
                    <label htmlFor="eh-date-filter">
                        <SlidersHorizontal size={14} aria-hidden="true" />
                        <span>Schedule</span>
                    </label>
                    <select
                        id="eh-date-filter"
                        value={dateFilter}
                        onChange={(e) => onDateFilterChange(e.target.value)}
                    >
                        <option value="all">Any Date</option>
                        <option value="upcoming">Upcoming Only</option>
                        <option value="month">This Month</option>
                        <option value="custom">Specific Date</option>
                    </select>
                </div>

                {dateFilter === 'custom' && (
                    <div className="eh-filter-field">
                        <label htmlFor="eh-custom-date">Date</label>
                        <input
                            id="eh-custom-date"
                            type="date"
                            value={customDate}
                            onChange={(e) => onCustomDateChange(e.target.value)}
                        />
                    </div>
                )}

                <div className="eh-filter-field eh-filter-field-sm">
                    <label htmlFor="eh-min-price">Min Price (₹)</label>
                    <input
                        id="eh-min-price"
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        value={minPrice}
                        onChange={(e) => onMinPriceChange(e.target.value)}
                    />
                </div>

                <div className="eh-filter-field eh-filter-field-sm">
                    <label htmlFor="eh-max-price">Max Price (₹)</label>
                    <input
                        id="eh-max-price"
                        type="number"
                        min="0"
                        step="1"
                        placeholder="Any"
                        value={maxPrice}
                        onChange={(e) => onMaxPriceChange(e.target.value)}
                    />
                </div>

                <div className="eh-filter-field">
                    <label htmlFor="eh-sort-select">Sort By</label>
                    <select
                        id="eh-sort-select"
                        value={sortBy}
                        onChange={(e) => onSortByChange(e.target.value)}
                    >
                        <option value="upcoming">Upcoming Date</option>
                        <option value="price-asc">Price: Low to High</option>
                        <option value="price-desc">Price: High to Low</option>
                        <option value="availability">Most Available</option>
                        <option value="newest">Newest Listed</option>
                    </select>
                </div>

                {hasActiveFilters && (
                    <button
                        type="button"
                        className="eh-btn eh-btn-ghost eh-btn-sm eh-reset-btn"
                        onClick={onReset}
                    >
                        <RotateCcw size={14} aria-hidden="true" />
                        <span>Reset</span>
                    </button>
                )}
            </div>
        </div>
    );
}

export default FilterPanel;
