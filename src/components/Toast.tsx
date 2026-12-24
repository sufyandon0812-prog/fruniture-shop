import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastItem } from '../types';

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm px-4 sm:px-0 no-print">
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
          ) : toast.type === 'warning' ? (
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
          ) : (
            <Info className="h-4 w-4 text-teal-700 shrink-0" />
          );

        const borderClass =
          toast.type === 'success'
            ? 'border-emerald-200'
            : toast.type === 'error'
              ? 'border-red-200'
              : toast.type === 'warning'
                ? 'border-amber-200'
                : 'border-slate-200';

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-2.5 rounded-lg bg-white border ${borderClass} px-3.5 py-3 shadow-lg text-sm text-slate-800`}
            role="status"
          >
            <div className="mt-0.5">{icon}</div>
            <p className="flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-slate-700 p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
