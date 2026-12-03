'use client';

import Link from 'next/link';
import { useParams, usePathname, useRouter, useSearchParams, useSelectedLayoutSegment } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { apiService } from '@/services/api';
import { readProfileSearchGrant, profileCardBackdrop } from '@/utils/profileSearchGrant';
import ProfileLoader, { ProfileLoadingContext } from './ProfileLoader';

type Access = 'checking' | 'available' | 'unavailable' | 'error';

function ProfileAccess({ profileId, fromSearch, isProfilePage, children }: {
  profileId: string;
  fromSearch: boolean;
  isProfilePage: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [access, setAccess] = useState<Access>('checking');
  const [attempt, setAttempt] = useState(0);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const grant = fromSearch ? readProfileSearchGrant(profileId) : undefined;
    apiService.getProfileAccess(profileId, grant, controller.signal).then(available => {
      if (!controller.signal.aborted) setAccess(available ? 'available' : 'unavailable');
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

  const unavailable = access === 'unavailable';
  const card = unavailable ? profileCardBackdrop(profileId) : undefined;
  return (
    <div className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-gray-100 px-4">
      {unavailable && <div aria-hidden="true" inert className="pointer-events-none absolute inset-0 -z-10">
        <div className="mx-auto max-w-3xl space-y-5 p-5 blur-sm">
          <div className="h-14 rounded-xl bg-white" />
          <div className="h-60 overflow-hidden rounded-3xl bg-gradient-to-br from-purple-100 to-slate-200">{card && <img src={card.photo} alt="" className="h-full w-full object-cover" />}</div>
          <div className="rounded-2xl bg-white p-6"><div className="mb-4 h-20 w-20 rounded-full bg-gray-200" />{card ? <p className="font-semibold">{card.name}</p> : <div className="h-4 w-1/3 rounded bg-gray-200" />}</div>
          <div className="h-52 rounded-2xl bg-white" />
        </div><div className="absolute inset-0 bg-black/35" />
      </div>}
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-access-title"
        className="w-full max-w-sm rounded-2xl border border-purple-100 bg-white p-6 text-center shadow-lg"
      >
        <h1 id="profile-access-title" className="text-xl font-bold text-gray-950">
          {unavailable ? 'Profile unavailable' : 'Could not check profile access'}
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          {unavailable ? 'You can return to where you were or go to Results.' : 'Try again or sign in to refresh your session.'}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {unavailable && (
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) router.back();
                else router.replace('/results');
              }}
              className="rounded-full bg-[#672DB7] px-4 py-2 text-sm font-semibold text-white"
            >
              Back
            </button>
          )}
          {!unavailable && (
            <button type="button" onClick={retry} className="rounded-full bg-[#672DB7] px-4 py-2 text-sm font-semibold text-white">
              Try again
            </button>
          )}
          {!unavailable && <Link href="/auth/login" className="text-sm font-semibold text-[#672DB7] underline">Sign in</Link>}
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
