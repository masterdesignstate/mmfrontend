import { useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import { getApiUrl, API_ENDPOINTS } from '@/config/api';
import { optimisticAnsweredNumbers, subscribeOptimisticAnswered } from '@/utils/optimisticAnswers';

interface AnsweredQuestionsResponse {
  answered_question_numbers: number[];
}

const EMPTY_NUMBERS: number[] = [];

export function useAnsweredQuestions(userId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<AnsweredQuestionsResponse>(
    userId ? `${getApiUrl(API_ENDPOINTS.ANSWERS)}my_answered_questions/?user=${userId}` : null,
    { dedupingInterval: 60000 }
  );
  const [local, setLocal] = useState<number[]>(() => optimisticAnsweredNumbers());
  useEffect(() => subscribeOptimisticAnswered(() => setLocal(optimisticAnsweredNumbers())), []);
  const server = data?.answered_question_numbers ?? EMPTY_NUMBERS;
  const answeredQuestionNumbers = useMemo(() => {
    if (!server.length && !local.length) return EMPTY_NUMBERS;
    return Array.from(new Set([...server, ...local]));
  }, [server, local]);
  return {
    answeredQuestionNumbers,
    answeredLoading: isLoading, answeredError: error,
    mutateAnswered: mutate,
  };
}
