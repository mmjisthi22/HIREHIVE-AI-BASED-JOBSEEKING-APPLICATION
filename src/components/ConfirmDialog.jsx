import React, { useEffect } from 'react';
import { AlertCircle, X } from 'lucide-react';

function ConfirmDialog({
  open,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onCancel?.();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, loading, onCancel]);

  if (!open) return null;

  const confirmClasses =
    variant === 'danger'
      ? 'bg-red-600 text-white hover:bg-red-700 border-red-600'
      : 'bg-[#2D8A68] text-white hover:bg-[#237154] border-[#2D8A68]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
        onClick={() => !loading && onCancel?.()}
        aria-hidden="true"
      />
      <div className="relative bg-white rounded-xl border border-gray-200 shadow-xl p-6 max-w-md w-full animate-slide-down">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                variant === 'danger' ? 'bg-red-50 text-red-600' : 'bg-[#EDF7F2] text-[#2D8A68]'
              }`}
            >
              <AlertCircle size={20} />
            </div>
            <h3 id="confirm-dialog-title" className="text-base font-bold text-gray-900">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => !loading && onCancel?.()}
            disabled={loading}
            aria-label="Close dialog"
            className="text-gray-400 hover:text-gray-700 p-1 rounded-md transition-colors disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <div className="text-sm text-gray-600 leading-relaxed mb-6">{message}</div>

        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium text-sm disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`flex-1 px-4 py-2.5 rounded-lg border font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 ${confirmClasses}`}
          >
            {loading && (
              <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            )}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
