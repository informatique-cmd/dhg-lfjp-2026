import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  message: string;
  subMessage?: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-[80] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const styleMap = {
          success: 'bg-white border-emerald-300 text-slate-800 shadow-lg',
          info: 'bg-white border-blue-300 text-slate-800 shadow-lg',
          warning: 'bg-amber-50 border-amber-300 text-amber-950 shadow-lg',
          error: 'bg-red-50 border-red-300 text-red-950 shadow-lg',
        };

        const iconMap = {
          success: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />,
          info: <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />,
          warning: <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />,
          error: <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />,
        };

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-xl border p-3.5 flex items-start gap-3 transition-all ${styleMap[toast.type]}`}
          >
            {iconMap[toast.type]}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold leading-snug">{toast.message}</p>
              {toast.subMessage && (
                <p className="text-xs text-slate-500 mt-1 leading-snug">{toast.subMessage}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="p-0.5 text-slate-400 hover:text-slate-700 rounded"
              aria-label="Fermer la notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default ToastContainer;
