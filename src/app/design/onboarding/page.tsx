'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import OnboardingShell from '@/components/OnboardingShell';
import MandatoryQuestionList from '@/components/MandatoryQuestionList';
import LiveQuestionEditor from '@/components/LiveQuestionEditor';
import {
  MANDATORY_QUESTION_PROMPTS, ONBOARDING_STEPS, isMandatoryQuestionNumber,
} from '@/constants/mandatoryQuestions';
import { clearPlayground, readPlaygroundAnswered } from './playgroundQuestions';

function OnboardingPlayground() {
  const router = useRouter();
  const params = useSearchParams();
  const selected = Number(params.get('question'));
  const open = isMandatoryQuestionNumber(selected);
  const [answered, setAnswered] = useState<number[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setAnswered(readPlaygroundAnswered());
  }, [selected]);

  const rows = ONBOARDING_STEPS.map(step => ({
    number: step.number,
    prompt: MANDATORY_QUESTION_PROMPTS[step.number],
    answered: answered.includes(step.number),
    href: `/design/onboarding?question=${step.number}`,
  }));
  const first = rows.find(row => !row.answered);

  useEffect(() => {
    if (open) return;
    const scroller = document.querySelector('main');
    const saved = sessionStorage.getItem('list-scroll:' + location.pathname);
    if (!scroller || saved == null) return;
    scroller.scrollTop = Number(saved);
  }, [open, rows.length]);

  const reset = () => {
    clearPlayground();
    setAnswered([]);
    setFinished(false);
    router.replace('/design/onboarding');
  };

  if (open) {
    return (
      <LiveQuestionEditor
        key={selected}
        number={selected}
        onboarding
        preview
        onClose={() => router.push('/design/onboarding')}
        onSaved={() => router.push('/design/onboarding')}
      />
    );
  }

  return (
    <OnboardingShell
      headerBrand={<b>Compatible<span className="text-[#672DB7]">First</span></b>}
      headerAction={(
        <button type="button" onClick={reset} className="cursor-pointer rounded-full border border-purple-200 px-4 py-2 text-sm font-semibold text-purple-900">
          Reset
        </button>
      )}
      nextLabel={finished ? 'Start over' : first ? 'Continue questions' : 'Finish'}
      onNext={() => {
        if (finished || !first) {
          if (finished) reset();
          else setFinished(true);
          return;
        }
        router.push(first.href);
      }}
    >
      <div className="mx-auto w-full max-w-xl pb-2">
        <div className="mb-5 rounded-3xl border border-purple-100 bg-gradient-to-br from-purple-100 via-purple-50 to-white px-6 py-8">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Mandatory <span className="text-[#672DB7]">Questions</span></h1>
          <p className="mt-3 text-sm leading-relaxed text-gray-700">Share what makes you who you are and what matters to you in a match. Everyone answers these questions before appearing in Results.</p>
        </div>
        {finished ? (
          <p className="rounded-2xl border border-purple-200 bg-purple-50 px-5 py-6 text-center text-sm text-purple-950">
            You answered every mandatory question.
          </p>
        ) : (
          <MandatoryQuestionList rows={rows} showCounts={false} />
        )}
      </div>
    </OnboardingShell>
  );
}

export default function OnboardingPlaygroundPage() {
  return (
    <Suspense fallback={null}>
      <OnboardingPlayground />
    </Suspense>
  );
}
