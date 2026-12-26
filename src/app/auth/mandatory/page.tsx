'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import OnboardingShell from '@/components/OnboardingShell';
import OnboardingHero from '@/components/OnboardingHero';
import MandatoryQuestionList from '@/components/MandatoryQuestionList';
import { OnboardingLogout } from '@/components/LiveQuestionEditor';
import { useQuestionMetadata } from '@/hooks/useQuestionMetadata';
import { useAnsweredQuestions } from '@/hooks/useAnsweredQuestions';
import { compareOnboardingOrder, MANDATORY_QUESTION_PROMPTS } from '@/constants/mandatoryQuestions';

export default function MandatoryPage() {
  const router = useRouter();
  // The introduction page sends people here with ?intro=1: they see the title first, while the
  // list loads behind it. Coming back from a question goes straight to the list.
  const showIntro = useSearchParams().get('intro') === '1';
  const [continued, setContinued] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const { mandatoryQuestionNumbers, metadataError, metadataLoading } = useQuestionMetadata();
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
  const rows = [...mandatoryQuestionNumbers].sort(compareOnboardingOrder).map(number => ({
    number, prompt: MANDATORY_QUESTION_PROMPTS[number],
    answered: answeredQuestionNumbers.includes(number),
    href: '/auth/question/' + number,
  }));
  useEffect(() => {
    const scroller = document.querySelector('main');
    const saved = sessionStorage.getItem('list-scroll:' + location.pathname);
    if (!scroller || saved == null) return;
    scroller.scrollTop = Number(saved);
  }, [rows.length, showIntro]);
  const first = rows.find(row => !row.answered);
  const error = metadataError || answeredError;
  const ready = Boolean(user) && !metadataLoading && !answeredLoading;
  useEffect(() => {
    if (showIntro && continued && ready) router.replace('/auth/mandatory');
  }, [showIntro, continued, ready, router]);
  const title = <>Mandatory <span className="text-[#672DB7]">Questions</span></>;
  if (showIntro) return <OnboardingShell headerBrand={<b>Compatible<span className="text-[#672DB7]">First</span></b>}
    headerAction={<OnboardingLogout />} nextLabel="Continue" loading={continued}
    onBack={() => router.push('/auth/introcard' + (user ? '?user_id=' + user : ''))}
    onNext={() => setContinued(true)}>
    <div className="mx-auto w-full max-w-xl pb-2">
      <OnboardingHero title={title}>
        These questions are the foundation of CompatibleFirst, which are mandatory for all users.
      </OnboardingHero>
    </div>
  </OnboardingShell>;
  return <OnboardingShell headerBrand={<b>Compatible<span className="text-[#672DB7]">First</span></b>}
    headerAction={<OnboardingLogout />} disabled={!user || answeredLoading || !rows.length || !!error}
    nextLabel={first ? 'Continue questions' : 'Continue to profile'}
    onNext={() => {
      if (first) router.push(first.href);
      else { localStorage.setItem('mandatory_questions_complete_' + user, 'true'); router.push('/feed'); }
    }}>
    <div className="mx-auto w-full max-w-xl pb-2">
      <h1 className="mb-4 text-2xl font-bold tracking-tight text-gray-950 sm:text-3xl">{title}</h1>
      {error ? <p role="alert">Could not load your questions. <button onClick={() => location.reload()}>Retry</button></p> : <MandatoryQuestionList rows={rows} showCounts={false} />}
    </div>
  </OnboardingShell>;
}
