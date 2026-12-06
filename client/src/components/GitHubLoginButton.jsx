import { useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import {
    exchangeGithubOAuthCode,
    fetchGithubAuthUrl,
    resolveAuthSession
} from '../services/api';

function GitHubIcon() {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
        >
            <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.69-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.03 11.03 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.38-5.25 5.67.41.35.78 1.05.78 2.12 0 1.53-.01 2.76-.01 3.14 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
        </svg>
    );
}

function GitHubLoginButton({ label = 'Continue with GitHub', redirectTo = null, onError }) {
    const { login } = useContext(AuthContext);
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const onErrorRef = useRef(onError);
    const redirectRef = useRef(redirectTo);

    useEffect(() => {
        onErrorRef.current = onError;
    }, [onError]);

    useEffect(() => {
        redirectRef.current = redirectTo;
    }, [redirectTo]);

    useEffect(() => {
        const handleMessage = async (event) => {
            const origin = event.origin || '';
            const isValidOrigin =
                origin === window.location.origin ||
                origin.endsWith('.run.app') ||
                origin.includes('localhost') ||
                origin.includes('127.0.0.1');
            if (!isValidOrigin) return;

            if (event.data?.type === 'GITHUB_OAUTH_ERROR') {
                setLoading(false);
                onErrorRef.current?.(
                    event.data.message || 'GitHub authentication could not be completed.'
                );
                return;
            }

            if (event.data?.type === 'GITHUB_OAUTH_SUCCESS' && event.data?.exchangeCode) {
                setLoading(true);
                try {
                    const res = await exchangeGithubOAuthCode(event.data.exchangeCode);
                    const { user: authUser, token: authToken } = await resolveAuthSession(
                        res.data
                    );
                    if (!authUser || !authToken || !login(authUser, authToken)) {
                        onErrorRef.current?.(
                            'GitHub sign-in completed, but session initialization failed.'
                        );
                        return;
                    }
                    const fallbackPath =
                        authUser.role === 'organizer' ? '/organizer-dashboard' : '/events';
                    navigate(redirectRef.current || fallbackPath, { replace: true });
                } catch (err) {
                    onErrorRef.current?.(
                        err.response?.data?.message ||
                            'Unable to complete GitHub sign-in. Please try again.'
                    );
                } finally {
                    setLoading(false);
                }
            }
        };

        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [login, navigate]);

    const handleGithubClick = async () => {
        if (loading) return;
        onErrorRef.current?.('');
        setLoading(true);
        try {
            const res = await fetchGithubAuthUrl(window.location.origin);
            const authUrl = res.data?.url;
            if (!authUrl) {
                throw new Error('Server did not return a GitHub authorization URL.');
            }

            const popup = window.open(
                authUrl,
                'eventhub_github_oauth',
                'width=600,height=720,noopener=false'
            );
            if (!popup) {
                setLoading(false);
                onErrorRef.current?.(
                    'Popup window was blocked by your browser. Please allow popups and try again.'
                );
            }
        } catch (err) {
            setLoading(false);
            onErrorRef.current?.(
                err.response?.data?.message ||
                    err.message ||
                    'GitHub OAuth is currently unavailable.'
            );
        }
    };

    return (
        <button
            type="button"
            className="eh-btn eh-btn-github eh-btn-block"
            disabled={loading}
            onClick={handleGithubClick}
        >
            {loading ? (
                <Loader2 size={17} className="eh-spin" aria-hidden="true" />
            ) : (
                <GitHubIcon />
            )}
            <span>{loading ? 'Connecting to GitHub...' : label}</span>
        </button>
    );
}

export default GitHubLoginButton;
