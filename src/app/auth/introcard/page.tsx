'use client';

import { useState, useEffect, type ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getApiUrl, API_ENDPOINTS } from '@/config/api';
import { ONBOARDING_STEPS } from '@/constants/mandatoryQuestions';
import OnboardingShell from '@/components/OnboardingShell';
import OnboardingHero from '@/components/OnboardingHero';
import { useQuestionMetadata } from '@/hooks/useQuestionMetadata';
import { useAnsweredQuestions } from '@/hooks/useAnsweredQuestions';

/** In the order the question editor asks for them. */
const FEATURES: { title: string; description: string; icon: ReactNode }[] = [
  {
    title: '1–5 Answers',
    description: 'Answer questions on a 1 to 5 scale.',
    icon: <><path d="M3 12h18" /><circle cx="14" cy="12" r="3" fill="currentColor" /></>,
  },
  {
    title: 'My Ideal Match',
    description: 'Submit answers that define what you’re looking for.',
    icon: <path d="M4.3 6.3a4.5 4.5 0 000 6.4L12 20.4l7.7-7.7a4.5 4.5 0 00-6.4-6.4L12 7.6l-1.3-1.3a4.5 4.5 0 00-6.4 0z" />,
  },
  {
    title: 'My Answers',
    description: 'Submit answers that define who you are.',
    icon: <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />,
  },
  {
    title: 'Importance',
    description: 'Rate how much each question matters to you.',
    icon: <path d="M5 20v-5M12 20V10M19 20V4" />,
  },
  {
    title: 'Add Note',
    description: 'An open-ended space to add context to any question.',
    icon: <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5M17.6 3.6a2 2 0 112.8 2.8L12 14.8 8 16l1.2-4 8.4-8.4z" />,
  },
  {
    title: 'Share Answer',
    description: 'Control what you can share with other users.',
    icon: <><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="3" /></>,
  },
];

export default function IntroCardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [userId, setUserId] = useState<string>('');
  const [answeredNumbers, setAnsweredNumbers] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  // Loaded here so the mandatory question list is ready before anyone reaches it.
  useQuestionMetadata();
  useAnsweredQuestions(userId || null);

  // `_v2_` because the mandatory block was renumbered from 1-10 to 1-14; a stale list
  // of old numbers would resume onboarding at the wrong step.
  const getLocalKey = (uid: string) => `onboarding_answered_numbers_v2_${uid}`;

  const getLocalAnswered = (uid: string): number[] => {
    try {
      return JSON.parse(localStorage.getItem(getLocalKey(uid)) || '[]');
    } catch { return []; }
  };

  useEffect(() => {
    const userIdParam = searchParams.get('user_id');
    const answeredParam = searchParams.get('answered');

    const resolvedUserId = userIdParam || localStorage.getItem('user_id') || '';
    if (resolvedUserId) {
      setUserId(resolvedUserId);
    }

    const localNums = resolvedUserId ? getLocalAnswered(resolvedUserId) : [];
    const merged = new Set<number>(localNums);

    if (answeredParam) {
      try {
        const parsed = JSON.parse(answeredParam) as number[];
        parsed.forEach(n => merged.add(n));
      } catch { /* ignore */ }
      setAnsweredNumbers(merged);
    } else if (resolvedUserId) {
      setAnsweredNumbers(merged);
      fetch(getApiUrl(`/users/${resolvedUserId}/`))
        .then(res => res.ok ? res.json() : null)
        .then(userData => {
          if (userData?.email) {
            return fetch(getApiUrl(API_ENDPOINTS.ONBOARDING_STATUS), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: userData.email })
            });
          }
          return null;
        })
        .then(res => res?.ok ? res.json() : null)
        .then(data => {
          if (data?.answered_mandatory_numbers) {
            const backendNums = data.answered_mandatory_numbers as number[];
            backendNums.forEach(n => merged.add(n));
          }
          setAnsweredNumbers(new Set(merged));
          localStorage.setItem(getLocalKey(resolvedUserId), JSON.stringify([...merged]));
        })
        .catch(() => {});
    }
  }, [searchParams]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && userId) {
        const freshNums = getLocalAnswered(userId);
        if (freshNums.length > 0) {
          setAnsweredNumbers(prev => {
            const updated = new Set(prev);
            freshNums.forEach(n => updated.add(n));
            return updated;
          });
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const handleFocus = () => {
      if (userId) {
        const freshNums = getLocalAnswered(userId);
        if (freshNums.length > 0) {
          setAnsweredNumbers(prev => {
            const updated = new Set(prev);
            freshNums.forEach(n => updated.add(n));
            return updated;
          });
        }
      }
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
    };
  }, [userId]);

  const handleNext = async () => {
    if (!userId) {
      setError('User ID is required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const freshLocal = getLocalAnswered(userId);
      const freshSet = new Set<number>([...answeredNumbers, ...freshLocal]);

      const nextUnanswered = ONBOARDING_STEPS
        .map(step => step.number)
        .find(qn => !freshSet.has(qn));

      // The guided tour (/auth/demo-question) is switched off for now: the page is still there,
      // but nothing links to it. Send first-timers through it from here to bring it back.
      router.push(nextUnanswered ? '/auth/mandatory?intro=1' : '/auth/mandatory');
    } catch (error) {
      console.error('Error navigating:', error);
      setError(error instanceof Error ? error.message : 'Failed to navigate');
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    const params = new URLSearchParams({ user_id: userId });
    router.push(`/auth/personal-details?${params.toString()}`);
  };

  return (
    <OnboardingShell
      headerBrand={<b>Compatible<span className="text-[#672DB7]">First</span></b>}
      progressPercent={25}
      onBack={handleBack}
      onNext={handleNext}
      loading={loading}
    >
      <div className="mx-auto w-full max-w-2xl pb-2">
        <OnboardingHero title={<span className="text-[#672DB7]">Introduction</span>}>
          The basic mechanics of CompatibleFirst.
        </OnboardingHero>

        {error && (
          <div role="alert" className="mb-3 rounded-lg border border-red-400 bg-red-100 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
          {FEATURES.map(({ title, description, icon }, index) => (
            <li
              key={title}
              className="intro-card rounded-2xl border border-purple-100 bg-white p-4 shadow-[0_4px_16px_-8px_rgba(103,45,183,0.25)] transition-colors hover:border-purple-300 sm:p-5"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_4px_10px_-2px_rgba(124,58,237,0.5)] sm:mb-4">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
                  {icon}
                </svg>
              </span>
              <h2 className="text-sm font-bold leading-tight text-gray-950 sm:text-base">{title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-gray-600 sm:text-sm">{description}</p>
            </li>
          ))}
        </ul>
      </div>
    </OnboardingShell>
  );
}
