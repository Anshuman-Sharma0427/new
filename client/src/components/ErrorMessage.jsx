import { AlertCircle, RefreshCw } from 'lucide-react';

function ErrorMessage({
    title = 'Something went wrong',
    message,
    onRetry,
    retryLabel = 'Try Again'
}) {
    if (!message) return null;

    return (
        <div className="eh-error-banner" role="alert">
            <div className="eh-error-banner-body">
                <AlertCircle size={20} aria-hidden="true" />
                <div>
                    <strong>{title}</strong>
                    <p>{message}</p>
                </div>
            </div>
            {onRetry && (
                <button type="button" className="eh-btn eh-btn-outline eh-btn-sm" onClick={onRetry}>
                    <RefreshCw size={15} aria-hidden="true" />
                    <span>{retryLabel}</span>
                </button>
            )}
        </div>
    );
}

export default ErrorMessage;
