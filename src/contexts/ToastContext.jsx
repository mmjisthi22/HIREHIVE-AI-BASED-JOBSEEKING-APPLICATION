import React, { useCallback, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { ToastContext } from './useToast';

const TOAST_STYLES = {
  success: {
    container: 'bg-white border-l-[#2D8A68] text-gray-900',
    icon: CheckCircle2,
    iconColor: 'text-[#2D8A68]',
  },
  error: {
    container: 'bg-white border-l-red-500 text-gray-900',
    icon: AlertCircle,
    iconColor: 'text-red-600',
  },
  warning: {
    container: 'bg-white border-l-amber-500 text-gray-900',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
  },
  info: {
    container: 'bg-white border-l-[#2B80E3] text-gray-900',
    icon: Info,
    iconColor: 'text-[#2B80E3]',
  },
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef({});

  const dismiss = useCallback((id) => {
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    (type, message, title = '', duration = 4500) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message }]);

      if (duration > 0) {
        timersRef.current[id] = setTimeout(() => {
          dismiss(id);
        }, duration);
      }
      return id;
    },
    [dismiss]
  );

  const api = useMemo(
    () => ({
      show,
      dismiss,
      success: (message, title = 'Success') => show('success', message, title),
      error: (message, title = 'Error') => show('error', message, title, 6000),
      warning: (message, title = 'Notice') => show('warning', message, title),
      info: (message, title = 'Info') => show('info', message, title),
    }),
    [show, dismiss]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed top-20 right-4 left-4 sm:left-auto z-[100] flex flex-col gap-2.5 sm:w-96 pointer-events-none"
      >
        {toasts.map((item) => {
          const style = TOAST_STYLES[item.type] || TOAST_STYLES.info;
          const IconComponent = style.icon;
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto animate-slide-down rounded-xl border border-gray-200 border-l-4 shadow-lg p-4 flex items-start gap-3 ${style.container}`}
            >
              <IconComponent size={19} className={`${style.iconColor} shrink-0 mt-0.5`} />
              <div className="flex-1 min-w-0">
                {item.title && (
                  <p className="text-sm font-semibold text-gray-900 leading-snug">{item.title}</p>
                )}
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed break-words">
                  {item.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="text-gray-400 hover:text-gray-700 p-1 rounded-md transition-colors shrink-0"
              >
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};
