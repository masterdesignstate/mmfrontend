import { redirect } from 'next/navigation';
import { FAITH } from '@/constants/mandatoryQuestions';

export default function Page() {
  redirect(`/auth/question/${FAITH}`);
}
