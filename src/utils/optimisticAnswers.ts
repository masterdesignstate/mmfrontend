/**
 * Question numbers marked answered before the save request returns.
 * The server list can still be the one fetched when the list opened, so the
 * checkmark has to survive that stale response.
 */
const optimistic = new Set<number>();
const listeners = new Set<() => void>();

const notify = () => listeners.forEach(listener => listener());

export const optimisticAnsweredNumbers = () => [...optimistic];

export function markQuestionAnswered(number: number) {
  optimistic.add(number);
  notify();
}

export function unmarkQuestionAnswered(number: number) {
  if (!optimistic.delete(number)) return;
  notify();
}

export function subscribeOptimisticAnswered(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
