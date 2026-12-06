import heroLiveConcert from '../assets/images/hero_live_concert_1796485424666.jpg';
import techConfImg from '../assets/images/event_technology_conf_1796485425417.jpg';
import sportsStadiumImg from '../assets/images/event_sports_stadium_1796485426046.jpg';
import businessSummitImg from '../assets/images/event_business_summit_1796485425097.jpg';
import educationWorkshopImg from '../assets/images/event_education_workshop_1796485425300.jpg';
import entertainmentFestivalImg from '../assets/images/event_entertainment_festival_1796485426602.jpg';

export const HERO_IMAGE = heroLiveConcert;

export const CATEGORIES = [
    {
        name: 'Music',
        subtitle: 'Live concerts, touring artists & festivals',
        image: heroLiveConcert
    },
    {
        name: 'Sports',
        subtitle: 'Marathons, stadium matches & tournaments',
        image: sportsStadiumImg
    },
    {
        name: 'Technology',
        subtitle: 'Developer summits, AI talks & hackathons',
        image: techConfImg
    },
    {
        name: 'Business',
        subtitle: 'Leadership forums & executive networking',
        image: businessSummitImg
    },
    {
        name: 'Education',
        subtitle: 'Hands-on workshops, bootcamps & seminars',
        image: educationWorkshopImg
    },
    {
        name: 'Entertainment',
        subtitle: 'Cultural showcases, night markets & live arts',
        image: entertainmentFestivalImg
    }
];

const CATEGORY_IMAGE_MAP = {
    music: heroLiveConcert,
    sports: sportsStadiumImg,
    technology: techConfImg,
    business: businessSummitImg,
    education: educationWorkshopImg,
    entertainment: entertainmentFestivalImg
};

export function getCategoryImage(category) {
    if (!category) return heroLiveConcert;
    return CATEGORY_IMAGE_MAP[category.toLowerCase()] || entertainmentFestivalImg;
}

export function getEventImage(event) {
    if (event?.image && typeof event.image === 'string' && event.image.trim()) {
        return event.image.trim();
    }
    if (event?.coverImage && typeof event.coverImage === 'string' && event.coverImage.trim()) {
        return event.coverImage.trim();
    }
    return getCategoryImage(event?.category);
}

export function formatCurrency(amount) {
    const value = Number(amount || 0);
    return `₹${value.toLocaleString('en-IN')}`;
}

export function formatEventDate(dateStr) {
    if (!dateStr) return 'Date TBD';
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return 'Date TBD';
    return parsed.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
}

export function isUpcomingEvent(dateStr) {
    if (!dateStr) return true;
    const eventDate = new Date(dateStr);
    if (Number.isNaN(eventDate.getTime())) return true;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return eventDate >= today;
}
