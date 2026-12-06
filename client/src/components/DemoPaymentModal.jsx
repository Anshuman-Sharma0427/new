import { useEffect } from 'react';
import {
    AlertCircle,
    CalendarDays,
    CheckCircle2,
    CreditCard,
    Loader2,
    MapPin,
    ShieldAlert,
    Smartphone,
    X,
    XCircle
} from 'lucide-react';
import { formatCurrency, formatEventDate } from '../utils/eventImages';

function DemoPaymentModal({
    session,
    paymentMethod,
    onPaymentMethodChange,
    processing,
    processingAction,
    failureMessage,
    onPayNow,
    onSimulateFailure,
    onCancelPayment
}) {
    useEffect(() => {
        if (!session) return undefined;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !processing) {
                onCancelPayment();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [session, processing, onCancelPayment]);

    if (!session) return null;

    const hasFailed = Boolean(failureMessage);

    return (
        <div
            className="eh-modal-backdrop"
            role="presentation"
            onClick={() => !processing && onCancelPayment()}
        >
            <div
                className="eh-modal eh-payment-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="eh-demo-pay-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="eh-modal-header">
                    <div className="eh-demo-header-title">
                        <span
                            className={`eh-payment-state-pill ${
                                hasFailed ? 'failed' : 'pending'
                            }`}
                        >
                            {hasFailed
                                ? 'Payment Failed'
                                : processing
                                  ? 'Processing Demo Payment...'
                                  : 'Awaiting Payment'}
                        </span>
                        <h3 id="eh-demo-pay-title">Simulated Payment Gateway</h3>
                    </div>
                    <button
                        type="button"
                        className="eh-modal-close"
                        aria-label="Close payment checkout"
                        disabled={processing}
                        onClick={onCancelPayment}
                    >
                        <X size={18} />
                    </button>
                </div>

                <div className="eh-demo-banner" role="note">
                    <ShieldAlert size={18} aria-hidden="true" />
                    <div>
                        <strong>DEMO PAYMENT — NO REAL MONEY WILL BE CHARGED</strong>
                        <p>
                            Simulated checkout for demonstration only. No real bank, card,
                            or UPI transaction is performed.
                        </p>
                    </div>
                </div>

                <div className="eh-payment-summary-box">
                    <div className="eh-payment-event-row">
                        <div>
                            <small>Event</small>
                            <strong>{session.event?.title}</strong>
                        </div>
                        <span className="eh-mono eh-session-tag">
                            {session.paymentSessionId}
                        </span>
                    </div>

                    <div className="eh-payment-meta-row">
                        <span>
                            <CalendarDays size={14} aria-hidden="true" />
                            {formatEventDate(session.event?.date)}
                            {session.event?.time ? ` · ${session.event.time}` : ''}
                        </span>
                        <span>
                            <MapPin size={14} aria-hidden="true" />
                            {session.event?.venue}
                        </span>
                    </div>

                    <div className="eh-payment-amounts">
                        <div className="eh-summary-row">
                            <span>
                                Tickets ({session.tickets} ×{' '}
                                {formatCurrency(session.unitPrice)})
                            </span>
                            <span className="eh-tabular">
                                {formatCurrency(session.subtotal)}
                            </span>
                        </div>
                        <div className="eh-summary-total">
                            <span>Amount Payable (INR)</span>
                            <strong className="eh-tabular">
                                {formatCurrency(session.totalAmount)}
                            </strong>
                        </div>
                    </div>
                </div>

                {!hasFailed ? (
                    <>
                        <div className="eh-method-section">
                            <span className="eh-method-label">
                                Select Simulated Payment Method
                            </span>
                            <div className="eh-method-grid" role="radiogroup" aria-label="Demo payment method">
                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={paymentMethod === 'demo_card'}
                                    className={`eh-method-option ${
                                        paymentMethod === 'demo_card' ? 'active' : ''
                                    }`}
                                    disabled={processing}
                                    onClick={() => onPaymentMethodChange('demo_card')}
                                >
                                    <CreditCard size={18} aria-hidden="true" />
                                    <div>
                                        <strong>Demo Card</strong>
                                        <span>Simulated Card · **** 4242</span>
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    role="radio"
                                    aria-checked={paymentMethod === 'demo_upi'}
                                    className={`eh-method-option ${
                                        paymentMethod === 'demo_upi' ? 'active' : ''
                                    }`}
                                    disabled={processing}
                                    onClick={() => onPaymentMethodChange('demo_upi')}
                                >
                                    <Smartphone size={18} aria-hidden="true" />
                                    <div>
                                        <strong>Demo UPI</strong>
                                        <span>demo.user@eventhub.sim</span>
                                    </div>
                                </button>
                            </div>
                        </div>

                        <div className="eh-demo-actions">
                            <button
                                type="button"
                                className="eh-btn eh-btn-primary eh-btn-block"
                                disabled={processing}
                                onClick={() => onPayNow(paymentMethod)}
                            >
                                {processing && processingAction === 'pay' ? (
                                    <>
                                        <Loader2
                                            size={17}
                                            className="eh-spin"
                                            aria-hidden="true"
                                        />
                                        <span>Confirming Demo Payment...</span>
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 size={17} aria-hidden="true" />
                                        <span>
                                            Pay Now ({formatCurrency(session.totalAmount)})
                                        </span>
                                    </>
                                )}
                            </button>

                            <div className="eh-demo-secondary-actions">
                                <button
                                    type="button"
                                    className="eh-btn eh-btn-danger-soft"
                                    disabled={processing}
                                    onClick={onSimulateFailure}
                                >
                                    {processing && processingAction === 'fail' ? (
                                        <>
                                            <Loader2
                                                size={15}
                                                className="eh-spin"
                                                aria-hidden="true"
                                            />
                                            <span>Simulating Failure...</span>
                                        </>
                                    ) : (
                                        <>
                                            <XCircle size={15} aria-hidden="true" />
                                            <span>Simulate Payment Failure</span>
                                        </>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    className="eh-btn eh-btn-outline"
                                    disabled={processing}
                                    onClick={onCancelPayment}
                                >
                                    Cancel Payment
                                </button>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="eh-demo-failed-box">
                        <div className="eh-inline-alert error eh-mb-24" role="alert">
                            <AlertCircle size={18} aria-hidden="true" />
                            <div>
                                <strong>Demo Payment Failed</strong>
                                <p>{failureMessage}</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            className="eh-btn eh-btn-primary eh-btn-block"
                            onClick={onCancelPayment}
                        >
                            Close &amp; Return to Event
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default DemoPaymentModal;
