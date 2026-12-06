import { createContext, useState, useEffect } from 'react';
import API from '../services/api';

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext();

function readStoredUser() {
    try {
        const raw = localStorage.getItem('user');
        if (!raw || raw === 'undefined' || raw === 'null') {
            if (raw !== null) localStorage.removeItem('user');
            return null;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            localStorage.removeItem('user');
            return null;
        }
        return parsed;
    } catch {
        localStorage.removeItem('user');
        return null;
    }
}

function readStoredToken() {
    try {
        const raw = localStorage.getItem('token');
        if (!raw || raw === 'undefined' || raw === 'null') {
            if (raw !== null) localStorage.removeItem('token');
            return null;
        }
        return raw;
    } catch {
        return null;
    }
}

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(() => readStoredUser());
    const [token, setToken] = useState(() => readStoredToken());

    useEffect(() => {
        if (token) {
            API.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        } else {
            delete API.defaults.headers.common['Authorization'];
        }
    }, [token]);

    const login = (userData, authToken) => {
        if (
            !userData ||
            typeof userData !== 'object' ||
            Array.isArray(userData) ||
            typeof authToken !== 'string' ||
            !authToken.trim()
        ) {
            setUser(null);
            setToken(null);
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            delete API.defaults.headers.common['Authorization'];
            return false;
        }

        const normalizedUser = {
            ...userData,
            id: userData.id || userData._id
        };

        setUser(normalizedUser);
        setToken(authToken);

        localStorage.setItem('user', JSON.stringify(normalizedUser));
        localStorage.setItem('token', authToken);

        API.defaults.headers.common['Authorization'] = `Bearer ${authToken}`;
        return true;
    };

    const logout = () => {
        setUser(null);
        setToken(null);

        localStorage.removeItem('user');
        localStorage.removeItem('token');

        delete API.defaults.headers.common['Authorization'];
    };

    return (
        <AuthContext.Provider value={{ user, token, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
};