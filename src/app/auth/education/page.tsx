import { redirect } from 'next/navigation';
import { EDUCATION } from '@/constants/mandatoryQuestions';

export default function Page() {
  redirect(`/auth/question/${EDUCATION}`);
}
