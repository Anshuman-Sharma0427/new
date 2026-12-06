import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
    AlertCircle,
    ArrowLeft,
    CalendarDays,
    CheckCircle2,
    Clock,
    Loader2,
    Mail,
    MapPin,
    QrCode,
    ShieldCheck,
    Ticket,
    User,
    Users,
    X,
    XCircle
} from 'lucide-react';
import { verifyBookingTicket } from '../services/api';
import { formatCurrency, formatEventDate } from '../utils/eventImages';

const TICKET_CODE_REGEX = /^[A-Za-z0-9_-]{4,128}$/;

function extractTicketCode(rawInput) {
    const trimmed = typeof rawInput === 'string' ? rawInput.trim() : '';
    if (!trimmed) {
        return {
            code: '',
            error: 'Please enter a ticket code or paste a scanned QR payload.'
        };
    }

    let candidate = trimmed;

    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
            const parsed = JSON.parse(trimmed);
            if (typeof parsed?.ticketCode === 'string' && parsed.ticketCode.trim()) {
                candidate = parsed.ticketCode.trim();
            } else {
                return {
                    code: '',
                    error: 'QR JSON payload does not contain a valid ticketCode field.'
                };
            }
        } catch {
            return {
                code: '',
                error: 'Invalid QR JSON payload. Paste valid QR data or enter the ticket code directly.'
            };
        }
    }

    if (!TICKET_CODE_REGEX.test(candidate)) {
        return {
            code: '',
            error: 'Invalid ticket code format. Use 4–128 characters (letters, numbers, hyphens, or underscores).'
        };
    }

    return { code: candidate, error: '' };
}

function VerifyTicket() {
    const [ticketInput, setTicketInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [validationError, setValidationError] = useState('');
    const [apiError, setApiError] = useState('');
    const [result, setResult] = useState(null);
    const [sessionChecks, setSessionChecks] = useState([]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setValidationError('');
        setApiError('');
        setResult(null);

        const { code, error } = extractTicketCode(ticketInput);
        if (error) {
            setValidationError(error);
            return;
        }

        setLoading(true);
        try {
            const response = await verifyBookingTicket(code);
            const data = response.data;
            setResult(data);
            setSessionChecks((prev) => [
                {
                    id: `${code}-${Date.now()}`,
                    ticketCode: data.ticketCode || code,
                    outcome: data.valid ? 'valid' : 'cancelled',
                    attendeeName: data.attendee?.name || 'Attendee',
                    eventTitle: data.event?.title || 'Event',
                    statusText: data.valid ? 'Confirmed' : 'Cancelled',
                    checkedAt: new Date().toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit'
                    })
                },
                ...prev.slice(0, 5)
            ]);
        } catch (err) {
            const message =
                err.response?.data?.message ||
                'Unable to verify ticket right now. Please try again.';
            setApiError(message);
            setSessionChecks((prev) => [
                {
                    id: `${code}-${Date.now()}`,
                    ticketCode: code,
                    outcome: 'error',
                    attendeeName: 'Verification failed',
                    eventTitle: message,
                    statusText: err.response?.status === 403 ? 'Unauthorized' : 'Invalid',
                    checkedAt: new Date().toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit'
                    })
                },
                ...prev.slice(0, 5)
            ]);
        } finally {
            setLoading(false);
        }
    };

    const handleClear = () => {
        setTicketInput('');
        setValidationError('');
        setApiError('');
        setResult(null);
    };

    return (
        <div className="eh-page">
            <section className="eh-page-banner eh-page-banner-compact">
                <div className="eh-container">
                    <Link to="/organizer-dashboard" className="eh-back-link-light">
                        <ArrowLeft size={16} aria-hidden="true" />
                        <span>Back to Organizer Dashboard</span>
                    </Link>
                    <span className="eh-hero-eyebrow">Organizer Gate Check</span>
                    <h1>Ticket Verification</h1>
                    <p>
                        Verify attendee entry passes by entering a ticket code or pasting
                        a scanned QR ticket payload.
                    </p>
                </div>
            </section>

            <section className="eh-container eh-section">
                <div className="eh-verify-grid">
                    <div className="eh-verify-main">
                        <div className="eh-verify-card">
                            <div className="eh-form-head">
                                <QrCode aria-hidden="true" />
                                <div>
                                    <h2>Verify Booking Ticket</h2>
                                    <p>
                                        Only tickets belonging to events you organize can be
                                        verified here.
                                    </p>
                                </div>
                            </div>

                            <form onSubmit={handleSubmit} className="eh-verify-form" noValidate>
                                <div className="eh-field">
                                    <label htmlFor="verify-ticket-input">
                                        Ticket Code or QR Payload
                                    </label>
                                    <div className="eh-verify-input-row">
                                        <div className="eh-inline-input eh-grow">
                                            <Ticket size={17} aria-hidden="true" />
                                            <input
                                                id="verify-ticket-input"
                                                type="text"
                                                placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                                                value={ticketInput}
                                                onChange={(e) => {
                                                    setTicketInput(e.target.value);
                                                    if (validationError) setValidationError('');
                                                }}
                                                autoComplete="off"
                                                spellCheck="false"
                                                aria-invalid={Boolean(validationError)}
                                            />
                                            {ticketInput && (
                                                <button
                                                    type="button"
                                                    className="eh-verify-clear-btn"
                                                    onClick={handleClear}
                                                    aria-label="Clear ticket code"
                                                >
                                                    <X size={16} aria-hidden="true" />
                                                </button>
                                            )}
                                        </div>

                                        <button
                                            type="submit"
                                            className="eh-btn eh-btn-primary"
                                            disabled={loading}
                                        >
                                            {loading ? (
                                                <>
                                                    <Loader2
                                                        size={17}
                                                        className="eh-spin"
                                                        aria-hidden="true"
                                                    />
                                                    <span>Verifying...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <ShieldCheck size={17} aria-hidden="true" />
                                                    <span>Verify Ticket</span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                    <span className="eh-field-hint">
                                        Supports raw booking ticket codes and JSON strings
                                        decoded from EventHub QR codes.
                                    </span>
                                </div>

                                {validationError && (
                                    <div className="eh-inline-alert error" role="alert">
                                        <AlertCircle size={17} aria-hidden="true" />
                                        <span>{validationError}</span>
                                    </div>
                                )}
                            </form>
                        </div>

                        {apiError && (
                            <div className="eh-verify-result invalid" role="alert">
                                <div className="eh-verify-result-head">
                                    <div className="eh-verify-status-icon invalid">
                                        <XCircle size={22} aria-hidden="true" />
                                    </div>
                                    <div>
                                        <span className="eh-verify-badge invalid">
                                            Verification Failed
                                        </span>
                                        <h3>Ticket Could Not Be Validated</h3>
                                        <p>{apiError}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {result && (
                            <div
                                className={`eh-verify-result ${
                                    result.valid ? 'valid' : 'invalid'
                                }`}
                                role="status"
                            >
                                <div className="eh-verify-result-head">
                                    <div
                                        className={`eh-verify-status-icon ${
                                            result.valid ? 'valid' : 'invalid'
                                        }`}
                                    >
                                        {result.valid ? (
                                            <CheckCircle2 size={24} aria-hidden="true" />
                                        ) : (
                                            <XCircle size={24} aria-hidden="true" />
                                        )}
                                    </div>
                                    <div>
                                        <span
                                            className={`eh-verify-badge ${
                                                result.valid ? 'valid' : 'invalid'
                                            }`}
                                        >
                                            {result.valid
                                                ? 'Valid Ticket · Entry Confirmed'
                                                : `Status: ${result.status || 'Cancelled'} · Entry Denied`}
                                        </span>
                                        <h3>
                                            {result.valid
                                                ? result.attendee?.name || 'Confirmed Attendee'
                                                : 'Ticket Is Not Valid for Entry'}
                                        </h3>
                                        <p>
                                            {result.message ||
                                                (result.valid
                                                    ? 'Ticket is valid and confirmed for entry.'
                                                    : 'This booking is cancelled and cannot be admitted.')}
                                        </p>
                                    </div>
                                </div>

                                <div className="eh-verify-details">
                                    <div className="eh-verify-detail-item">
                                        <User size={16} aria-hidden="true" />
                                        <div>
                                            <span>Attendee</span>
                                            <strong>{result.attendee?.name || 'Attendee'}</strong>
                                        </div>
                                    </div>

                                    <div className="eh-verify-detail-item">
                                        <Mail size={16} aria-hidden="true" />
                                        <div>
                                            <span>Email</span>
                                            <strong>{result.attendee?.email || '—'}</strong>
                                        </div>
                                    </div>

                                    <div className="eh-verify-detail-item">
                                        <CalendarDays size={16} aria-hidden="true" />
                                        <div>
                                            <span>Event</span>
                                            <strong>{result.event?.title || '—'}</strong>
                                        </div>
                                    </div>

                                    <div className="eh-verify-detail-item">
                                        <Clock size={16} aria-hidden="true" />
                                        <div>
                                            <span>Schedule</span>
                                            <strong>
                                                {formatEventDate(result.event?.date)}
                                                {result.event?.time
                                                    ? ` · ${result.event.time}`
                                                    : ''}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="eh-verify-detail-item">
                                        <MapPin size={16} aria-hidden="true" />
                                        <div>
                                            <span>Venue</span>
                                            <strong>{result.event?.venue || '—'}</strong>
                                        </div>
                                    </div>

                                    <div className="eh-verify-detail-item">
                                        <Ticket size={16} aria-hidden="true" />
                                        <div>
                                            <span>Pass Quantity</span>
                                            <strong>
                                                {result.tickets ?? 1}{' '}
                                                {result.tickets === 1 ? 'Ticket' : 'Tickets'}
                                                {typeof result.totalAmount === 'number'
                                                    ? ` · ${formatCurrency(result.totalAmount)}`
                                                    : ''}
                                            </strong>
                                        </div>
                                    </div>
                                </div>

                                <div className="eh-verify-code-bar">
                                    <div>
                                        <span className="eh-verify-code-label">Ticket Code</span>
                                        <code className="eh-mono">{result.ticketCode}</code>
                                    </div>
                                    <span
                                        className={`eh-status-text ${
                                            result.status === 'confirmed'
                                                ? 'confirmed'
                                                : 'cancelled'
                                        }`}
                                    >
                                        {result.status}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    <aside className="eh-verify-aside">
                        <div className="eh-verify-aside-card">
                            <h3>How Gate Verification Works</h3>
                            <ul className="eh-verify-checklist">
                                <li>
                                    <CheckCircle2 size={16} aria-hidden="true" />
                                    <span>
                                        Enter the UUID ticket code printed on the attendee&apos;s
                                        pass or paste the scanned QR JSON payload.
                                    </span>
                                </li>
                                <li>
                                    <CheckCircle2 size={16} aria-hidden="true" />
                                    <span>
                                        Ownership is enforced automatically — only tickets for
                                        events you created can be verified.
                                    </span>
                                </li>
                                <li>
                                    <CheckCircle2 size={16} aria-hidden="true" />
                                    <span>
                                        Cancelled or unrecognized codes are flagged immediately
                                        to prevent duplicate or invalid entry.
                                    </span>
                                </li>
                            </ul>

                            <Link
                                to="/attendees"
                                className="eh-btn eh-btn-outline eh-btn-block"
                            >
                                <Users size={16} aria-hidden="true" />
                                <span>Open Attendee Roster</span>
                            </Link>
                        </div>

                        {sessionChecks.length > 0 && (
                            <div className="eh-verify-aside-card">
                                <h3>Recent Checks (This Session)</h3>
                                <ul className="eh-verify-history">
                                    {sessionChecks.map((item) => (
                                        <li key={item.id} className="eh-verify-history-item">
                                            <div>
                                                <strong>{item.attendeeName}</strong>
                                                <span className="eh-verify-history-sub">
                                                    {item.eventTitle}
                                                </span>
                                                <code className="eh-mono eh-verify-history-code">
                                                    {item.ticketCode}
                                                </code>
                                            </div>
                                            <div className="eh-verify-history-meta">
                                                <span
                                                    className={`eh-verify-mini-badge ${item.outcome}`}
                                                >
                                                    {item.statusText}
                                                </span>
                                                <span>{item.checkedAt}</span>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </aside>
                </div>
            </section>
        </div>
    );
}

export default VerifyTicket;
