import { redirect } from 'next/navigation';
import { DIET } from '@/constants/mandatoryQuestions';

export default function Page() {
  redirect(`/auth/question/${DIET}`);
}
