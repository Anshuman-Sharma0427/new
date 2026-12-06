import { Search, X } from 'lucide-react';
import { CATEGORIES } from '../utils/eventImages';

function SearchBar({
    value,
    onChange,
    category = '',
    onCategoryChange,
    showCategory = false,
    onSubmit,
    placeholder = 'Search events by title, venue, or keyword...',
    buttonLabel = 'Search'
}) {
    const handleFormSubmit = (e) => {
        e.preventDefault();
        if (onSubmit) {
            onSubmit({ query: value, category });
        }
    };

    return (
        <form className="eh-search-bar" onSubmit={handleFormSubmit} role="search">
            <div className="eh-search-input-wrap">
                <Search size={19} className="eh-search-icon" aria-hidden="true" />
                <label htmlFor="eh-search-input" className="eh-sr-only">
                    Search events
                </label>
                <input
                    id="eh-search-input"
                    type="text"
                    placeholder={placeholder}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                />
                {value && (
                    <button
                        type="button"
                        className="eh-search-clear"
                        aria-label="Clear search"
                        onClick={() => onChange('')}
                    >
                        <X size={16} />
                    </button>
                )}
            </div>

            {showCategory && onCategoryChange && (
                <div className="eh-search-select-wrap">
                    <label htmlFor="eh-search-category" className="eh-sr-only">
                        Category
                    </label>
                    <select
                        id="eh-search-category"
                        value={category}
                        onChange={(e) => onCategoryChange(e.target.value)}
                    >
                        <option value="">All Categories</option>
                        {CATEGORIES.map((cat) => (
                            <option key={cat.name} value={cat.name}>
                                {cat.name}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            <button type="submit" className="eh-btn eh-btn-primary eh-search-btn">
                {buttonLabel}
            </button>
        </form>
    );
}

export default SearchBar;
