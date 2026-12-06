import { useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, Eye, EyeOff, LogIn } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import API, {
    exchangeGithubOAuthCode,
    resolveAuthSession
} from '../services/api';
import GitHubLoginButton from '../components/GitHubLoginButton';

const REMEMBER_EMAIL_KEY = 'eventhub_remembered_email';

function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useContext(AuthContext);

    const savedEmail = localStorage.getItem(REMEMBER_EMAIL_KEY) || '';

    const [formData, setFormData] = useState({
        email: savedEmail,
        password: ''
    });
    const [rememberEmail, setRememberEmail] = useState(Boolean(savedEmail));
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(
        () => new URLSearchParams(location.search).get('oauthError') || ''
    );

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const exchangeCode = params.get('githubExchange');
        const oauthError = params.get('oauthError');

        if (oauthError) {
            navigate('/login', { replace: true });
            return;
        }

        if (!exchangeCode) return;
        let active = true;
        (async () => {
            setLoading(true);
            try {
                const res = await exchangeGithubOAuthCode(exchangeCode);
                const { user: authUser, token: authToken } = await resolveAuthSession(
                    res.data
                );
                if (active && authUser && authToken && login(authUser, authToken)) {
                    const fallbackPath =
                        authUser.role === 'organizer'
                            ? '/organizer-dashboard'
                            : '/events';
                    navigate(fallbackPath, { replace: true });
                } else if (active) {
                    setError('Unable to complete GitHub sign-in session.');
                    navigate('/login', { replace: true });
                }
            } catch (err) {
                if (active) {
                    setError(
                        err.response?.data?.message ||
                            'GitHub sign-in session expired. Please try again.'
                    );
                    navigate('/login', { replace: true });
                }
            } finally {
                if (active) setLoading(false);
            }
        })();
        return () => {
            active = false;
        };
    }, [location.search, login, navigate]);

    const handleChange = (e) => {
        setError('');
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;
        setError('');

        const trimmedEmail = formData.email.trim().toLowerCase();
        if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
            setError('Please enter a valid email address.');
            return;
        }
        if (!formData.password) {
            setError('Please enter your password.');
            return;
        }

        setLoading(true);
        try {
            const response = await API.post('/auth/login', {
                email: trimmedEmail,
                password: formData.password
            });

            const { user: authUser, token: authToken } = await resolveAuthSession(
                response.data
            );

            if (!authUser || !authToken) {
                setError('Unexpected response from server during login. Please try again.');
                return;
            }

            if (rememberEmail) {
                localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
            } else {
                localStorage.removeItem(REMEMBER_EMAIL_KEY);
            }

            const ok = login(authUser, authToken);
            if (!ok) {
                setError('Unable to initialize session from login response.');
                return;
            }

            const fallbackPath =
                authUser.role === 'organizer'
                    ? '/organizer-dashboard'
                    : '/events';
            const redirectTo = location.state?.from || fallbackPath;
            navigate(redirectTo, { replace: true });
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    err.message ||
                    'Login failed. Please verify your credentials.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="eh-auth-page">
            <div className="eh-auth-card">
                <div className="eh-auth-badge" aria-hidden="true">
                    <CalendarDays size={26} />
                </div>

                <h1>Welcome Back</h1>
                <p className="eh-auth-sub">
                    Sign in to manage bookings, view tickets, or host events on EventHub.
                </p>

                <form onSubmit={handleSubmit} noValidate>
                    <div className="eh-field">
                        <label htmlFor="login-email">Email Address</label>
                        <input
                            id="login-email"
                            type="email"
                            name="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={formData.email}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="eh-field">
                        <label htmlFor="login-password">Password</label>
                        <div className="eh-password-wrap">
                            <input
                                id="login-password"
                                type={showPassword ? 'text' : 'password'}
                                name="password"
                                autoComplete="current-password"
                                placeholder="Enter your password"
                                value={formData.password}
                                onChange={handleChange}
                                required
                            />
                            <button
                                type="button"
                                className="eh-password-toggle"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                onClick={() => setShowPassword((prev) => !prev)}
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    <label className="eh-checkbox-row">
                        <input
                            type="checkbox"
                            checked={rememberEmail}
                            onChange={(e) => setRememberEmail(e.target.checked)}
                        />
                        <span>Remember my email on this device</span>
                    </label>

                    {error && (
                        <p className="eh-form-error" role="alert">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="eh-btn eh-btn-primary eh-btn-block"
                        disabled={loading}
                    >
                        <LogIn size={17} aria-hidden="true" />
                        <span>{loading ? 'Signing in...' : 'Login to EventHub'}</span>
                    </button>
                </form>

                <div className="eh-auth-or" role="separator">
                    <span>or</span>
                </div>

                <GitHubLoginButton
                    label="Continue with GitHub"
                    redirectTo={location.state?.from || null}
                    onError={setError}
                />

                <p className="eh-auth-switch">
                    New to EventHub? <Link to="/signup">Create an account</Link>
                </p>
            </div>
        </div>
    );
}

export default Login;
