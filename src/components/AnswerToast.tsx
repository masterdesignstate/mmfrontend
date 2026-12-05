'use client';

import { useEffect, useState } from 'react';

export interface AnswerToastMessage {
  id: number;
  title: string;
  prompt: string;
  answer: string;
  error?: boolean;
}

let current: AnswerToastMessage | null = null;
let nextId = 1;
let timer = 0;
const listeners = new Set<(toast: AnswerToastMessage | null) => void>();

const emit = (toast: AnswerToastMessage | null) => {
  current = toast;
  listeners.forEach(listener => listener(toast));
};

/** Survives the editor unmounting as soon as the answer is accepted. */
export function showAnswerToast(toast: Omit<AnswerToastMessage, 'id'>) {
  window.clearTimeout(timer);
  emit({ ...toast, id: nextId++ });
  timer = window.setTimeout(() => emit(null), toast.error ? 6400 : 4200);
}

export default function AnswerToastHost() {
  const [toast, setToast] = useState<AnswerToastMessage | null>(current);

  useEffect(() => subscribe(setToast), []);

  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-[400] flex justify-center px-4 sm:top-20">
      <div
        key={toast.id}
        role="status"
        className={`answer-toast-in pointer-events-auto w-full max-w-sm rounded-2xl border bg-white px-4 py-3 shadow-[0_16px_40px_rgba(17,24,39,0.14)] ${
          toast.error ? 'border-red-200' : 'border-purple-100'
        }`}
      >
        <div className="flex items-start gap-3">
          <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${
            toast.error ? 'bg-red-600' : 'bg-[#672DB7]'
          }`}>
            {toast.error ? (
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            )}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-black">{toast.title}</p>
            <p className="mt-0.5 line-clamp-2 text-sm text-gray-600">{toast.prompt}</p>
            <p className={`mt-1 line-clamp-2 text-sm font-medium ${toast.error ? 'text-red-700' : 'text-[#672DB7]'}`}>
              {toast.answer}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function subscribe(listener: (toast: AnswerToastMessage | null) => void) {
  listeners.add(listener);
  listener(current);
  return () => listeners.delete(listener);
}
