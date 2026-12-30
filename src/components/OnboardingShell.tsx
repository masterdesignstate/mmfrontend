'use client';

import Image from 'next/image';
import type { ReactNode } from 'react';
import {
  MobileQuestionActionDock,
  MobileQuestionActionsProvider,
} from '@/components/MobileQuestionActions';

interface OnboardingShellProps {
  children: ReactNode;
  /** 0–100. Omit to hide the progress bar (e.g. when editing from the questions page). */
  progressPercent?: number | null;
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  loadingLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  /** Extra classes for the scrollable content area. */
  contentClassName?: string;
  /** Optional brand text centred in the header (used by the intro card). */
  headerTitle?: string;
  headerBrand?: ReactNode;
  headerAction?: ReactNode;
  /** One note for the whole question, independent of its Me/Them answer rows. */
  questionNote?: string;
  onQuestionNoteChange?: (note: string) => void;
}

/**
 * App shell for every onboarding step.
 *
 * The footer is in-flow and `shrink-0` while the content area is the only scroller, so the
 * Next button is always on screen. The pages used to pair a `fixed bottom-0` footer with a
 * `min-h-[calc(100vh-80px)]` main, which let content run underneath the buttons.
 * `100dvh` (not `100vh`) keeps that true while mobile browser chrome shows and hides.
 */
export default function OnboardingShell({
  children,
  progressPercent = null,
  onBack,
  onNext,
  nextLabel = 'Next',
  loadingLabel = 'Loading...',
  loading = false,
  disabled = false,
  contentClassName = '',
  headerTitle,
  headerBrand,
  headerAction,
  questionNote,
  onQuestionNoteChange,
}: OnboardingShellProps) {
  const questionNoteControl = onQuestionNoteChange
    ? { value: questionNote || '', onChange: onQuestionNoteChange }
    : undefined;

  return (
    <MobileQuestionActionsProvider questionNote={questionNoteControl}>
      <div className="flex h-[100dvh] flex-col overflow-hidden bg-white">
        <div
          className={`flex shrink-0 items-center justify-between p-3 sm:p-4 ${
            headerTitle || headerBrand || headerAction ? 'border-b border-gray-100' : ''
          }`}
        >
          <div className="flex items-center gap-2">
            <Image src="/assets/mmlogox.png" alt={headerBrand ? '' : 'Logo'} width={32} height={32} />
            {headerBrand}
          </div>
          {headerTitle && (
            <>
              <h1 className="text-sm font-semibold text-gray-900 sm:text-base">{headerTitle}</h1>
              <div className="w-8" />
            </>
          )}
          {headerAction}
        </div>

        {/* Every step centres its content vertically, so a short step (one slider) and a
            tall one (the six ethnicity cards) sit in the same place instead of one hugging
            the header. `my-auto` on the content, NOT `justify-center` on the scroller: an
            auto margin only absorbs *positive* free space, so tall content falls back to
            top-aligned and stays scrollable. `justify-center` instead overflows both ends,
            which put the title above scrollTop 0 and made it unreachable.

            The last section's bottom margin sits below the content but still counts toward
            scrollHeight, so a page that otherwise fits produced a few pixels of scroll and a
            scrollbar that moved nothing. Drop it; the pane's own padding closes the page. */}
        <main
          className={`flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-3 py-2 [&>*]:my-auto [&>*>*:last-child]:mb-0 sm:px-6 sm:py-4 ${contentClassName}`}
        >
          {children}
        </main>

        <MobileQuestionActionDock />

        <footer className="shrink-0 border-t border-gray-200 bg-white">
          {progressPercent !== null && (
            <div className="h-1 w-full bg-gray-200">
              <div className="h-full bg-black" style={{ width: `${progressPercent}%` }} />
            </div>
          )}

          <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="cursor-pointer font-medium text-gray-900 transition-colors hover:text-gray-500"
              >
                Back
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={onNext}
              disabled={loading || disabled}
              className={`rounded-md px-8 py-3 font-medium transition-colors ${
                !loading && !disabled
                  ? 'cursor-pointer bg-black text-white hover:bg-gray-800'
                  : 'cursor-not-allowed bg-gray-300 text-gray-500'
              }`}
            >
              {loading ? (
                <span className="flex items-center justify-center">
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-b-2 border-white" />
                  {loadingLabel}
                </span>
              ) : (
                nextLabel
              )}
            </button>
          </div>
        </footer>
      </div>
    </MobileQuestionActionsProvider>
  );
}

/**
 * The question on an answer page: its number to the left of the wording, and an optional
 * line of help below. Mandatory and optional questions share it so they read the same.
 */
export function QuestionHeading({ number, question, subtext, as: Tag = 'h1' }: {
  /** Omit on a second question for the same number (the Me half of a one-page question). */
  number?: number;
  question: string;
  subtext?: string;
  as?: 'h1' | 'h2';
}) {
  return (
    <div className="question-side-in mx-auto mb-3 max-w-[640px] text-center sm:mb-5">
      <Tag className="break-words text-lg font-semibold leading-snug text-black sm:text-2xl">
        {number !== undefined && <span>{number}.{' '}</span>}
        {question}
      </Tag>
      {subtext && <p className="mt-1 text-sm text-gray-600 sm:mt-2 sm:text-base">{subtext}</p>}
    </div>
  );
}

/** Shared responsive heading block: step number + question text. */
export function OnboardingTitle({
  step,
  question,
  questionKey,
  children,
}: {
  step: string;
  question: string;
  /** Remounts the question line so a side change can fade in. */
  questionKey?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-2 text-center sm:mb-6 lg:mb-8">
      <h1 className="mb-0.5 text-lg font-bold text-black sm:mb-2 sm:text-2xl lg:text-3xl">{step}</h1>
      {question.trim() && (
      <p
        key={questionKey}
        className={`mb-1 break-words text-base font-normal text-black sm:mb-4 sm:text-xl lg:text-2xl ${
          questionKey ? 'question-side-in' : ''
        }`}
      >
        {question}
      </p>
      )}
      {children}
    </div>
  );
}
