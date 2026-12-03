import { redirect } from 'next/navigation';
import { IDEOLOGY } from '@/constants/mandatoryQuestions';

export default function Page() {
  redirect(`/auth/question/${IDEOLOGY}`);
}
