'use client';

import { useEffect, useState } from 'react';

interface AnswerToastMessage {
  id: number;
  message: string;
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
export function showAnswerToast(message: string) {
  window.clearTimeout(timer);
  emit({ message, id: nextId++ });
  timer = window.setTimeout(() => emit(null), 2400);
}

export default function AnswerToastHost() {
  const [toast, setToast] = useState<AnswerToastMessage | null>(current);

  useEffect(() => subscribe(setToast), []);

  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[400] flex justify-center px-4">
      <div
        key={toast.id}
        role="status"
        className="answer-toast-in max-w-full rounded-full bg-black px-5 py-2.5 text-center text-sm font-medium text-white shadow-lg"
      >
        {toast.message}
      </div>
    </div>
  );
}

function subscribe(listener: (toast: AnswerToastMessage | null) => void) {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}
