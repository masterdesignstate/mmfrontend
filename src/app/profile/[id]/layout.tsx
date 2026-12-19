'use client';

import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams, useSelectedLayoutSegment } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { apiService, type ProfileUnavailableReason } from '@/services/api';
import { readProfileSearchGrant } from '@/utils/profileSearchGrant';
import ProfileLoader, { ProfileBackdropContext, ProfileLoadingContext } from './ProfileLoader';

type Access = 'checking' | 'available' | 'unavailable' | 'error';

const UNAVAILABLE_COPY: Record<ProfileUnavailableReason, { title: string; body: string }> = {
  no_match: {
    title: 'Profile unavailable',
    body: 'One of you updated your preferences, so this profile isn’t shown anymore.',
  },
  // They hid the viewer. Same wording as no_match, so it doesn't tell anyone they were hidden.
  hidden: {
    title: 'Profile unavailable',
    body: 'This profile isn’t available to you anymore.',
  },
  inactive: {
    title: 'This profile isn’t active',
    body: 'This account is paused or closed right now.',
  },
};

function ProfileAccess({ profileId, fromSearch, isProfilePage, children }: {
  profileId: string;
  fromSearch: boolean;
  isProfilePage: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [access, setAccess] = useState<Access>('checking');
  const [reason, setReason] = useState<ProfileUnavailableReason>('inactive');
  const [attempt, setAttempt] = useState(0);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const grant = fromSearch ? readProfileSearchGrant(profileId) : undefined;
    apiService.getProfileAccess(profileId, grant, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      if (!result.available) setReason(result.reason);
      setAccess(result.available ? 'available' : 'unavailable');
    }).catch(() => {
      if (!controller.signal.aborted) setAccess('error');
    });
    return () => controller.abort();
  }, [attempt, fromSearch, profileId]);

  const retry = useCallback(() => {
    setAccess('checking');
    setProfileLoading(true);
    setAttempt(previous => previous + 1);
  }, []);

  useEffect(() => {
    const handlePageshow = (event: PageTransitionEvent) => {
      if (event.persisted) retry();
    };
    window.addEventListener('pageshow', handlePageshow);
    return () => window.removeEventListener('pageshow', handlePageshow);
  }, [retry]);

  if (access === 'checking' || access === 'available') {
    return (
      <ProfileLoadingContext.Provider value={setProfileLoading}>
        {(access === 'checking' || (isProfilePage && profileLoading)) && <ProfileLoader />}
        {access === 'available' && children}
      </ProfileLoadingContext.Provider>
    );
  }

  if (access === 'unavailable') {
    return (
      <div className="relative isolate min-h-dvh overflow-hidden">
        {/* Their real profile, blurred and inert behind the dialog. */}
        <div aria-hidden="true" inert className="pointer-events-none fixed inset-0 -z-10 select-none overflow-hidden blur-md">
          <ProfileBackdropContext.Provider value={true}>{children}</ProfileBackdropContext.Provider>
        </div>
        <div className="fixed inset-0 -z-10 bg-black/30" />
        <div className="grid min-h-dvh place-items-center px-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-access-title"
            aria-describedby="profile-access-body"
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-lg"
          >
            <h1 id="profile-access-title" className="text-xl font-bold text-gray-950">{UNAVAILABLE_COPY[reason].title}</h1>
            <p id="profile-access-body" className="mt-2 text-sm text-gray-600">{UNAVAILABLE_COPY[reason].body}</p>
            <button
              type="button"
              autoFocus
              onClick={() => {
                if (window.history.length > 1) router.back();
                else router.replace('/results');
              }}
              className="mt-5 cursor-pointer rounded-full bg-[#672DB7] px-6 py-2 text-sm font-semibold text-white"
            >
              Back
            </button>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-gray-100 px-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-access-title"
        className="w-full max-w-sm rounded-2xl border border-purple-100 bg-white p-6 text-center shadow-lg"
      >
        <h1 id="profile-access-title" className="text-xl font-bold text-gray-950">Could not check profile access</h1>
        <p className="mt-2 text-sm text-gray-600">Try again or sign in to refresh your session.</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={retry} className="rounded-full bg-[#672DB7] px-4 py-2 text-sm font-semibold text-white">
            Try again
          </button>
          <Link href="/auth/login" className="text-sm font-semibold text-[#672DB7] underline">Sign in</Link>
          <Link href="/results" className="rounded-full border border-purple-200 px-4 py-2 text-sm font-semibold text-[#672DB7]">
            Results
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function MemberProfileLayout({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const fromSearch = useSearchParams().get('from') === 'search';
  const isProfilePage = useSelectedLayoutSegment() === null;
  return (
    <ProfileAccess key={`${pathname}:${fromSearch}`} profileId={id} fromSearch={fromSearch} isProfilePage={isProfilePage}>
      {children}
    </ProfileAccess>
  );
}
