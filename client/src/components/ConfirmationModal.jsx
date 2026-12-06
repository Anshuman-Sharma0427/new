import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

function ConfirmationModal({
    isOpen,
    title,
    description,
    confirmLabel = 'Confirm',
    cancelLabel = 'Keep It',
    variant = 'danger',
    loading = false,
    onConfirm,
    onCancel
}) {
    useEffect(() => {
        if (!isOpen) return undefined;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !loading) {
                onCancel();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, loading, onCancel]);

    if (!isOpen) return null;

    return (
        <div
            className="eh-modal-backdrop"
            role="presentation"
            onClick={() => !loading && onCancel()}
        >
            <div
                className="eh-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="eh-modal-title"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="eh-modal-header">
                    <div className={`eh-modal-icon ${variant}`}>
                        <AlertTriangle size={20} aria-hidden="true" />
                    </div>
                    <button
                        type="button"
                        className="eh-modal-close"
                        aria-label="Close dialog"
                        disabled={loading}
                        onClick={onCancel}
                    >
                        <X size={18} />
                    </button>
                </div>

                <h3 id="eh-modal-title">{title}</h3>
                <p>{description}</p>

                <div className="eh-modal-actions">
                    <button
                        type="button"
                        className="eh-btn eh-btn-ghost"
                        disabled={loading}
                        onClick={onCancel}
                    >
                        {cancelLabel}
                    </button>
                    <button
                        type="button"
                        className={`eh-btn ${variant === 'danger' ? 'eh-btn-danger' : 'eh-btn-primary'}`}
                        disabled={loading}
                        onClick={onConfirm}
                    >
                        {loading ? 'Processing...' : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ConfirmationModal;
