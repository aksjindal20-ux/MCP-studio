import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error';
}

interface ToastProps {
  toast: ToastMessage | null;
}

export const Toast: React.FC<ToastProps> = ({ toast }) => {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-12 right-5 z-50 flex items-center gap-2 px-3.5 py-2 rounded-md border border-zinc-700 bg-[#18181b] text-xs font-medium text-zinc-100 shadow-lg"
    >
      {toast.tone === 'error' ? (
        <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
      )}
      <span>{toast.text}</span>
    </div>
  );
};
