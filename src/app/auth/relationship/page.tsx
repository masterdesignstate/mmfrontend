import { redirect } from 'next/navigation';
import { RELATIONSHIP } from '@/constants/mandatoryQuestions';

export default function Page() {
  redirect(`/auth/question/${RELATIONSHIP}`);
}
