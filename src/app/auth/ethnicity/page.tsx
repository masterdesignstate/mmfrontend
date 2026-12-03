import { redirect } from 'next/navigation';
import { ETHNICITY } from '@/constants/mandatoryQuestions';

export default function Page() {
  redirect(`/auth/question/${ETHNICITY}`);
}
