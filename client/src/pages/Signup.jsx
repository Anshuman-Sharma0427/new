import { useContext, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Eye, EyeOff, UserPlus } from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import API, { normalizeUser, resolveAuthSession } from '../services/api';
import GitHubLoginButton from '../components/GitHubLoginButton';

function Signup() {
    const navigate = useNavigate();
    const { login } = useContext(AuthContext);

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        role: 'user',
        organizerCode: ''
    });

    const createdAccountRef = useRef(null);

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (e) => {
        setError('');
        if (e.target.name === 'email') {
            createdAccountRef.current = null;
        }
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (loading) return;
        setError('');

        const trimmedName = formData.name.trim();
        const trimmedEmail = formData.email.trim().toLowerCase();

        if (trimmedName.length < 2) {
            setError('Please enter your full name (at least 2 characters).');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
            setError('Please enter a valid email address.');
            return;
        }
        if (formData.password.length < 6) {
            setError('Password must be at least 6 characters long.');
            return;
        }
        if (formData.password !== formData.confirmPassword) {
            setError('Passwords do not match. Please re-enter carefully.');
            return;
        }

        setLoading(true);
        try {
            let signupUser =
                createdAccountRef.current?.email === trimmedEmail
                    ? createdAccountRef.current.user
                    : null;

            if (!createdAccountRef.current || createdAccountRef.current.email !== trimmedEmail) {
                const signupPayload = {
                    name: trimmedName,
                    email: trimmedEmail,
                    password: formData.password,
                    role: formData.role
                };
                if (formData.role === 'organizer' && formData.organizerCode.trim()) {
                    signupPayload.organizerCode = formData.organizerCode.trim();
                }

                const signupResponse = await API.post('/auth/signup', signupPayload);

                if (typeof signupResponse.data === 'string') {
                    setError(
                        'Signup endpoint returned HTML instead of JSON. Please verify the backend API server is running.'
                    );
                    return;
                }

                // If backend returns a token directly on signup, complete session immediately
                const directSession = await resolveAuthSession(signupResponse.data);
                if (directSession.token && directSession.user) {
                    login(directSession.user, directSession.token);
                    navigate(
                        directSession.user.role === 'organizer'
                            ? '/organizer-dashboard'
                            : '/events',
                        { replace: true }
                    );
                    return;
                }

                signupUser = normalizeUser(signupResponse.data?.user);
                createdAccountRef.current = {
                    email: trimmedEmail,
                    user: signupUser
                };
            }

            const loginResponse = await API.post('/auth/login', {
                email: trimmedEmail,
                password: formData.password
            });

            const { user: authUser, token: authToken } = await resolveAuthSession(
                loginResponse.data,
                signupUser
            );

            if (!authUser || !authToken) {
                setError(
                    'Account created, but automatic login returned an unexpected response. Please log in.'
                );
                return;
            }

            const ok = login(authUser, authToken);
            if (!ok) {
                setError(
                    'Account created, but session initialization failed. Please log in.'
                );
                return;
            }

            navigate(
                authUser.role === 'organizer'
                    ? '/organizer-dashboard'
                    : '/events',
                { replace: true }
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    err.message ||
                    'Signup failed. Please check your details and try again.'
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

                <h1>Create Account</h1>
                <p className="eh-auth-sub">
                    Join EventHub to book unforgettable experiences or host your own events.
                </p>

                <form onSubmit={handleSubmit} noValidate>
                    <div className="eh-field">
                        <label htmlFor="signup-name">Full Name</label>
                        <input
                            id="signup-name"
                            type="text"
                            name="name"
                            autoComplete="name"
                            placeholder="Enter your full name"
                            value={formData.name}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="eh-field">
                        <label htmlFor="signup-email">Email Address</label>
                        <input
                            id="signup-email"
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
                        <label htmlFor="signup-password">Password</label>
                        <div className="eh-password-wrap">
                            <input
                                id="signup-password"
                                type={showPassword ? 'text' : 'password'}
                                name="password"
                                autoComplete="new-password"
                                placeholder="Minimum 6 characters"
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

                    <div className="eh-field">
                        <label htmlFor="signup-confirm-password">Confirm Password</label>
                        <div className="eh-password-wrap">
                            <input
                                id="signup-confirm-password"
                                type={showConfirmPassword ? 'text' : 'password'}
                                name="confirmPassword"
                                autoComplete="new-password"
                                placeholder="Re-enter your password"
                                value={formData.confirmPassword}
                                onChange={handleChange}
                                required
                            />
                            <button
                                type="button"
                                className="eh-password-toggle"
                                aria-label={
                                    showConfirmPassword
                                        ? 'Hide confirm password'
                                        : 'Show confirm password'
                                }
                                onClick={() => setShowConfirmPassword((prev) => !prev)}
                            >
                                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    <div className="eh-field">
                        <label htmlFor="signup-role">Account Role</label>
                        <select
                            id="signup-role"
                            name="role"
                            value={formData.role}
                            onChange={handleChange}
                        >
                            <option value="user">Attendee (Browse &amp; Book Tickets)</option>
                            <option value="organizer">Organizer (Create &amp; Manage Events)</option>
                        </select>
                    </div>

                    {formData.role === 'organizer' && (
                        <div className="eh-field">
                            <label htmlFor="signup-organizer-code">Organizer Invite Code</label>
                            <input
                                id="signup-organizer-code"
                                type="password"
                                name="organizerCode"
                                autoComplete="off"
                                placeholder="Enter authorized organizer invite code"
                                value={formData.organizerCode}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    )}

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
                        <UserPlus size={17} aria-hidden="true" />
                        <span>{loading ? 'Creating Account...' : 'Create Account'}</span>
                    </button>
                </form>

                <div className="eh-auth-or" role="separator">
                    <span>or</span>
                </div>

                <GitHubLoginButton
                    label="Sign up with GitHub"
                    onError={setError}
                />

                <p className="eh-auth-switch">
                    Already have an account? <Link to="/login">Login</Link>
                </p>
            </div>
        </div>
    );
}

export default Signup;
