import React, { createContext, useCallback, useContext, useState } from 'react';
import { ToastNotice } from '../types';
import { X } from 'lucide-react';

interface ToastContextValue {
  pushToast: (notice: Omit<ToastNotice, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (notice: Omit<ToastNotice, 'id'>) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev.slice(-2), { ...notice, id }]);
      window.setTimeout(() => removeToast(id), 3600);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-2 px-4 pt-3 safe-top">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            onClick={() => {
              toast.onClick?.();
              removeToast(toast.id);
            }}
            className={`pointer-events-auto flex w-full max-w-md items-start justify-between gap-3 rounded-[8px] border bg-[#191919] px-4 py-3 transition-colors ${
              toast.tone === 'error'
                ? 'border-[#ff7a17]/60'
                : toast.tone === 'accent'
                  ? 'border-[#a0c3ec]/60'
                  : 'border-[#212327]'
            } ${toast.onClick ? 'cursor-pointer active:bg-[#1a1c20]' : ''}`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    toast.tone === 'error'
                      ? 'bg-[#ff7a17]'
                      : toast.tone === 'accent'
                        ? 'bg-[#a0c3ec]'
                        : 'bg-white'
                  }`}
                />
                <p className="truncate text-[14px] text-white">{toast.title}</p>
              </div>
              {toast.body && (
                <p className="mt-1 line-clamp-2 text-[13px] text-[#7d8187]">{toast.body}</p>
              )}
            </div>
            <button
              type="button"
              aria-label="关闭通知"
              onClick={(e) => {
                e.stopPropagation();
                removeToast(toast.id);
              }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#7d8187] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
