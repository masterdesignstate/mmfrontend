'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import LiveQuestionEditor from '@/components/LiveQuestionEditor';
import LegacyQuestionPage from './LegacyPage';
import { DIET, EDUCATION, ETHNICITY, FAITH, FIRST_OPTIONAL_QUESTION_NUMBER, IDEOLOGY, RELATIONSHIP, isMandatoryQuestionNumber } from '@/constants/mandatoryQuestions';

const groups: Record<string, number> = {
  relationship: RELATIONSHIP, ethnicity: ETHNICITY, education: EDUCATION,
  diet: DIET, faith: FAITH, ideology: IDEOLOGY,
};
export default function QuestionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const params = useSearchParams();
  const number = groups[id] || Number(params.get('question_number') || id);
  const onboarding = !params.has('context') && !params.has('from_questions_page');
  const leave = () => router.push(onboarding ? '/auth/mandatory' : '/questions');
  // Optional questions use the same editor outside onboarding (two-way ideal match slider).
  if (Number.isInteger(number) && number >= FIRST_OPTIONAL_QUESTION_NUMBER) {
    const back = () => router.push('/questions');
    return <LiveQuestionEditor key={number} number={number} onboarding={false} onClose={back} onSaved={back} />;
  }
  if (!isMandatoryQuestionNumber(number)) return <LegacyQuestionPage />;
  return <LiveQuestionEditor key={number} number={number} onboarding={onboarding} onClose={leave} onSaved={leave} />;
}
