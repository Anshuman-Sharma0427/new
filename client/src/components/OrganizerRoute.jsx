import { useContext } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

function OrganizerRoute({ children }) {
    const { user, token } = useContext(AuthContext);
    const location = useLocation();

    if (!user || typeof user !== 'object' || !token) {
        return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    }

    if (user.role !== 'organizer') {
        return <Navigate to="/events" replace />;
    }

    return children;
}

export default OrganizerRoute;
