import type { ReactNode } from 'react';

/** The purple banner that opens an onboarding page: a big title and one line under it. */
export default function OnboardingHero({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div className="mb-5 rounded-3xl border border-purple-100 bg-gradient-to-br from-purple-100 via-purple-50 to-white px-6 py-8">
      <h1 className="text-3xl font-bold tracking-tight text-gray-950 sm:text-4xl">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-gray-700 sm:text-base">{children}</p>
    </div>
  );
}
