import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { fetchEvents } from '../services/api';
import SearchBar from '../components/SearchBar';
import FilterPanel from '../components/FilterPanel';
import EventCard from '../components/EventCard';
import LoadingSkeleton from '../components/LoadingSkeleton';
import EmptyState from '../components/EmptyState';
import ErrorMessage from '../components/ErrorMessage';

function Events() {
    const [searchParams, setSearchParams] = useSearchParams();
    const search = searchParams.get('q') || '';
    const category = searchParams.get('category') || '';

    const [events, setEvents] = useState([]);
    const [dateFilter, setDateFilter] = useState('all');
    const [customDate, setCustomDate] = useState('');
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [sortBy, setSortBy] = useState('upcoming');

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const apiParams = useMemo(() => {
        const params = {};
        if (search.trim()) params.q = search.trim();
        if (category) params.category = category;
        if (dateFilter === 'upcoming' || dateFilter === 'month') {
            params.dateFilter = dateFilter;
        } else if (dateFilter === 'custom' && customDate) {
            params.date = customDate;
        }
        if (minPrice !== '' && Number(minPrice) >= 0) {
            params.minPrice = minPrice;
        }
        if (maxPrice !== '' && Number(maxPrice) >= 0) {
            params.maxPrice = maxPrice;
        }
        if (sortBy && sortBy !== 'upcoming') {
            params.sort = sortBy;
        }
        return params;
    }, [search, category, dateFilter, customDate, minPrice, maxPrice, sortBy]);

    const loadEvents = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const response = await fetchEvents(apiParams);
            setEvents(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    'Unable to load events right now. Please try again.'
            );
        } finally {
            setLoading(false);
        }
    }, [apiParams]);

    useEffect(() => {
        let active = true;
        const timer = setTimeout(async () => {
            try {
                const response = await fetchEvents(apiParams);
                if (active) {
                    setEvents(Array.isArray(response.data) ? response.data : []);
                    setError('');
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.message ||
                            'Unable to load events right now. Please try again.'
                    );
                }
            } finally {
                if (active) setLoading(false);
            }
        }, 200);

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [apiParams]);

    const syncUrlParams = (nextQ, nextCat) => {
        const params = new URLSearchParams();
        if (nextQ.trim()) params.set('q', nextQ.trim());
        if (nextCat) params.set('category', nextCat);
        setSearchParams(params, { replace: true });
    };

    const handleSearchChange = (val) => {
        const params = new URLSearchParams();
        if (val) params.set('q', val);
        if (category) params.set('category', category);
        setSearchParams(params, { replace: true });
    };

    const handleCategoryChange = (nextCat) => {
        syncUrlParams(search, nextCat);
    };

    const handleResetFilters = () => {
        setDateFilter('all');
        setCustomDate('');
        setMinPrice('');
        setMaxPrice('');
        setSortBy('upcoming');
        setSearchParams({}, { replace: true });
    };

    const hasActiveFilters = Boolean(
        search.trim() ||
            category ||
            dateFilter !== 'all' ||
            minPrice !== '' ||
            maxPrice !== '' ||
            sortBy !== 'upcoming'
    );

    return (
        <div className="eh-page">
            <section className="eh-page-banner">
                <div className="eh-container eh-page-banner-inner">
                    <span className="eh-hero-eyebrow">Event Discovery</span>
                    <h1>Explore Amazing Events</h1>
                    <p>
                        Discover concerts, sports, technology summits, and community
                        workshops happening near you.
                    </p>

                    <div className="eh-banner-search">
                        <SearchBar
                            value={search}
                            onChange={handleSearchChange}
                            onSubmit={() => syncUrlParams(search, category)}
                            placeholder="Search by event name, venue, or category..."
                            buttonLabel="Search"
                        />
                    </div>
                </div>
            </section>

            <section className="eh-container eh-section">
                <FilterPanel
                    category={category}
                    onCategoryChange={handleCategoryChange}
                    dateFilter={dateFilter}
                    onDateFilterChange={setDateFilter}
                    customDate={customDate}
                    onCustomDateChange={setCustomDate}
                    minPrice={minPrice}
                    onMinPriceChange={setMinPrice}
                    maxPrice={maxPrice}
                    onMaxPriceChange={setMaxPrice}
                    sortBy={sortBy}
                    onSortByChange={setSortBy}
                    hasActiveFilters={hasActiveFilters}
                    onReset={handleResetFilters}
                />

                <div className="eh-results-bar">
                    <h2>{category ? `${category} Events` : 'All Events'}</h2>
                    <span className="eh-muted eh-tabular">
                        {loading
                            ? 'Loading...'
                            : `${events.length} ${
                                  events.length === 1 ? 'event' : 'events'
                              } found`}
                    </span>
                </div>

                {loading ? (
                    <LoadingSkeleton variant="cards" count={6} />
                ) : error ? (
                    <ErrorMessage
                        title="Unable to load events"
                        message={error}
                        onRetry={loadEvents}
                    />
                ) : events.length > 0 ? (
                    <div className="eh-events-grid">
                        {events.map((event) => (
                            <EventCard key={event._id} event={event} />
                        ))}
                    </div>
                ) : (
                    <EmptyState
                        icon={CalendarDays}
                        title="No matching events found"
                        description={
                            hasActiveFilters
                                ? 'Try clearing or adjusting your search query, category, or date filters.'
                                : 'No events have been published yet. Check back soon or create an organizer account.'
                        }
                        actionLabel={hasActiveFilters ? 'Clear All Filters' : 'Create Account'}
                        actionTo={hasActiveFilters ? undefined : '/signup'}
                        onAction={hasActiveFilters ? handleResetFilters : undefined}
                    />
                )}
            </section>
        </div>
    );
}

export default Events;
