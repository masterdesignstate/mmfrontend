'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import OnboardingShell from '@/components/OnboardingShell';
import MandatoryQuestionList from '@/components/MandatoryQuestionList';
import { OnboardingLogout } from '@/components/LiveQuestionEditor';
import { useQuestionMetadata } from '@/hooks/useQuestionMetadata';
import { useAnsweredQuestions } from '@/hooks/useAnsweredQuestions';
import { FEMALE, MALE, MANDATORY_QUESTION_PROMPTS } from '@/constants/mandatoryQuestions';

export default function MandatoryPage() {
  const router = useRouter();
  const [user, setUser] = useState<string | null>(null);
  const { mandatoryQuestionNumbers, answerCounts, genderAnswerCount, metadataError } = useQuestionMetadata();
  const { answeredQuestionNumbers, answeredLoading, answeredError } = useAnsweredQuestions(user);
  useEffect(() => {
    const id = localStorage.getItem('user_id');
    if (!id) {
      router.replace('/auth/login');
      return;
    }
    setUser(id);
    const resumeKey = 'live_onboarding_resume_' + id;
    const resume = Number(localStorage.getItem(resumeKey));
    if (resume) {
      localStorage.removeItem(resumeKey);
      router.replace('/auth/question/' + resume);
    }
  }, [router]);
  const numbers = [...new Set(mandatoryQuestionNumbers.map(n => n === MALE ? FEMALE : n))];
  const rows = numbers.map(number => ({
    number, prompt: number === FEMALE ? 'Gender' : MANDATORY_QUESTION_PROMPTS[number],
    answered: answeredQuestionNumbers.includes(number) || (number === FEMALE && answeredQuestionNumbers.includes(MALE)),
    count: number === FEMALE ? genderAnswerCount : answerCounts[number],
    href: '/auth/question/' + number,
  }));
  useEffect(() => {
    const scroller = document.querySelector('main');
    const saved = sessionStorage.getItem('list-scroll:' + location.pathname);
    if (!scroller || saved == null) return;
    scroller.scrollTop = Number(saved);
  }, [rows.length]);
  const first = rows.find(row => !row.answered);
  const error = metadataError || answeredError;
  return <OnboardingShell headerBrand={<b>Compatible <span className="text-[#672DB7]">First</span></b>}
    headerAction={<OnboardingLogout />} disabled={!user || answeredLoading || !rows.length || !!error}
    nextLabel={first ? 'Continue questions' : 'Continue to profile'}
    onNext={() => {
      if (first) router.push(first.href);
      else { localStorage.setItem('mandatory_questions_complete_' + user, 'true'); router.push('/feed'); }
    }}>
    <div className="mx-auto w-full max-w-xl pb-2">
      <div className="mb-5 rounded-3xl border border-purple-100 bg-gradient-to-br from-purple-100 via-purple-50 to-white px-6 py-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Mandatory <span className="text-[#672DB7]">questions</span></h1>
        <p className="mt-3 text-sm leading-relaxed text-gray-700">Share what makes you who you are and what matters to you in a match. Everyone answers these questions before appearing in Results.</p>
      </div>
      {error ? <p role="alert">Could not load your questions. <button onClick={() => location.reload()}>Retry</button></p> : <MandatoryQuestionList rows={rows} />}
    </div>
  </OnboardingShell>;
}
