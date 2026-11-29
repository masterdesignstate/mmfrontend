'use client';

import type { ReactNode } from 'react';
import OnboardingShell from '@/components/OnboardingShell';
import MandatoryQuestionList from '@/components/MandatoryQuestionList';
import { useQuestionMetadata } from '@/hooks/useQuestionMetadata';
import { ETHNICITY, ONBOARDING_STEPS } from '@/constants/mandatoryQuestions';

import { ETHNICITY_STEPS } from './useQuestionPreview';

type Variant = 'list' | 'cards' | 'modern';

/**
 * Unsaved preview of a step before the questions begin. It lists every mandatory
 * onboarding question in order. Three layouts, same titles and prompts.
 */
export default function MandatoryQuestionsSample({ variant, cards }: {
  variant: Variant;
  cards?: { onNext: () => void; ready: boolean; ethnicityAnswered: boolean; headerAction?: ReactNode; message?: ReactNode };
}) {
  if (variant === 'cards' && cards) {
    return (
      <OnboardingShell
        headerBrand={<span className="font-bold tracking-tight text-gray-950">Compatible <span className="text-[#672DB7]">First</span></span>}
        headerAction={cards.headerAction}
        onNext={cards.onNext}
        nextLabel={cards.ethnicityAnswered ? 'Review Ethnicity' : 'Start'}
        disabled={!cards.ready}
      >
        <div className="mx-auto w-full max-w-xl pb-2">
          <div className="mb-5 rounded-3xl border border-purple-100 bg-gradient-to-br from-purple-100 via-purple-50 to-white px-5 py-7 sm:mb-6 sm:px-8 sm:py-9">
            <h1 className="text-3xl font-bold tracking-tight text-gray-950 sm:text-4xl">Mandatory <span className="text-[#672DB7]">questions</span></h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-gray-700 sm:text-base">
              Share what makes you who you are and what matters to you in a match. Everyone answers these questions before appearing in Results.
            </p>
          </div>
          <CardsLayout ethnicityAnswered={cards.ethnicityAnswered} />
          {cards.message}
        </div>
      </OnboardingShell>
    );
  }

  return (
    <OnboardingShell headerTitle="CompatibleFirst" onNext={() => {}} nextLabel="Start">
      <div className="mx-auto w-full max-w-xl pb-2">
        <div className="mb-4 text-center sm:mb-6">
          <h1 className="text-lg font-bold text-black sm:text-2xl lg:text-3xl">Mandatory questions</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-gray-500 sm:text-base">
            Everyone answers these before their profile can appear in Results. You’ll answer each
            one for yourself and for your ideal match.
          </p>
          <p className="mt-3 text-xs font-semibold text-gray-900 sm:text-sm">
            {ONBOARDING_STEPS.length} questions
          </p>
        </div>

        {variant === 'list' && <ListLayout />}
        {variant === 'cards' && <CardsLayout />}
        {variant === 'modern' && <ModernLayout />}
      </div>
    </OnboardingShell>
  );
}

function ListLayout() {
  return (
    <ol className="space-y-2">
      {ONBOARDING_STEPS.map((step) => (
        <li
          key={step.number}
          className="flex items-start gap-3 rounded-2xl bg-[#F8F8F8] px-3.5 py-3 sm:px-4"
        >
          <span className="w-6 shrink-0 pt-0.5 text-sm font-bold tabular-nums text-[#672DB7]">
            {step.number}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900 sm:text-base">{step.label}</p>
            <p className="mt-0.5 text-xs leading-snug text-gray-500 sm:text-sm">{step.prompt}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function CardsLayout({ ethnicityAnswered = false }: { ethnicityAnswered?: boolean }) {
  const { answerCounts } = useQuestionMetadata();
  return (
    <MandatoryQuestionList rows={ONBOARDING_STEPS.map(step => ({
      number: step.number,
      prompt: step.prompt,
      answered: step.number === ETHNICITY && ethnicityAnswered,
      count: answerCounts[step.number],
      href: step.number === ETHNICITY ? ETHNICITY_STEPS : undefined,
    }))} />
  );
}

function ModernLayout() {
  return (
    <ol className="overflow-hidden rounded-2xl border border-[#ECECEC] bg-white">
      {ONBOARDING_STEPS.map((step, index) => (
        <li
          key={step.number}
          className={`flex items-center gap-4 px-4 py-3.5 sm:px-5 ${
            index === ONBOARDING_STEPS.length - 1 ? '' : 'border-b border-[#F0F0F0]'
          }`}
        >
          <span className="w-6 shrink-0 text-sm font-semibold tabular-nums text-[#672DB7]">
            {String(step.number).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-950 sm:text-[15px]">{step.label}</p>
            <p className="mt-0.5 text-xs leading-snug text-gray-500 sm:text-sm">{step.prompt}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
