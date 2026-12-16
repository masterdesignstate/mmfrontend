'use client';

import Image from 'next/image';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getApiUrl, API_ENDPOINTS } from '@/config/api';
import posthog from 'posthog-js';
import { PREVIEW_STORAGE_PREFIX, takeQuestionPreviewResume } from '@/app/design/useQuestionPreview';

type OnboardingStatusResponse = {
  step?: string;
  step_url?: unknown;
  user_id?: string;
  is_admin?: boolean;
};

const addUserIdParam = (path: string, userId?: string) => {
  if (!userId) return path;

  const [pathname, queryString = ''] = path.split('?');
  const params = new URLSearchParams(queryString);
  params.set('user_id', userId);
  return `${pathname}?${params.toString()}`;
};

const getOnboardingRedirectPath = (
  onboardingData: OnboardingStatusResponse,
  fallbackUserId?: string
) => {
  const resolvedUserId = onboardingData.user_id || fallbackUserId;

  switch (onboardingData.step) {
    case 'personal_details':
      return addUserIdParam('/auth/personal-details', resolvedUserId);
    case 'add_photo':
      return addUserIdParam('/auth/add-photo', resolvedUserId);
    case 'gender':
      // Still partway through the mandatory questions. Sending these users to /feed
      // dropped them onto the "Complete Your Profile" gate instead of the step they
      // stopped at; the intro card routes them to the first unanswered question.
      return '/auth/mandatory';
    case 'complete':
      return '/feed';
    default:
      if (typeof onboardingData.step_url === 'string' && onboardingData.step_url.startsWith('/')) {
        return onboardingData.step_url;
      }
      console.warn('⚠️ Invalid onboarding redirect response, falling back to feed:', onboardingData);
      return '/feed';
  }
};

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // Sent here by apiService when the server session expired while the page still had a user id.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('expired') === '1') {
      setError('Your session expired. Please log in again.');
    }
  }, []);

  // Clear all stored data when landing on login page (but preserve celebrated matches)
  useEffect(() => {
    // Save keys to preserve before clearing
    const preservedKeys: { [key: string]: string } = {};
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith('live_onboarding_') || key.startsWith(PREVIEW_STORAGE_PREFIX) || key.startsWith('celebrated_matches_') || key.startsWith('onboarding_answered_numbers_') || key.startsWith('impostor_') || key === 'is_impostor') {
        preservedKeys[key] = localStorage.getItem(key) || '';
      }
    });

    // Clear all localStorage
    localStorage.clear();

    // Restore preserved keys
    Object.keys(preservedKeys).forEach(key => {
      localStorage.setItem(key, preservedKeys[key]);
    });
    
    sessionStorage.clear();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Make API call to authenticate user
      const apiUrl = `/member-api${API_ENDPOINTS.LOGIN}`;
      console.log('🌐 Making API call to:', apiUrl);
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email,
          password: password
        })
      });

      const data = await response.json();

      if (response.ok) {
        // Login successful
        console.log('✅ Login successful:', data);

        const normalizedEmail = email.trim().toLowerCase();
        const userId = data?.user_id || data?.user_data?.id;
        const isAdminLogin = Boolean(data?.is_admin || data?.user_data?.is_admin);

        if (userId) {
          localStorage.setItem('user_id', userId);
          posthog.identify(userId, { email: normalizedEmail });
        }

        posthog.capture('user_logged_in', { email: normalizedEmail, is_admin: isAdminLogin });

        const resume = localStorage.getItem('live_onboarding_resume_' + userId);
        if (resume !== null && /^\d+$/.test(resume) && (!data?.email_verification_required || data?.email_verified)) {
          localStorage.removeItem('live_onboarding_resume_' + userId);
          router.replace(Number(resume) ? '/auth/question/' + resume : '/auth/mandatory');
          return;
        }
        if (isAdminLogin) {
          console.log('🛡️ Admin login detected, redirecting directly to dashboard');
          localStorage.setItem('is_admin', 'true');
          router.replace((userId && takeQuestionPreviewResume(userId)) || '/dashboard');
          return;
        }

        localStorage.removeItem('is_admin');

        if (data?.email_verification_required && !data?.email_verified) {
          const params = new URLSearchParams({ email: normalizedEmail });
          router.push(`/auth/check-email?${params.toString()}`);
          return;
        }

        const preview = userId && takeQuestionPreviewResume(userId);
        if (preview) {
          router.replace(preview);
          return;
        }

        // Check onboarding status for members.
        try {
            const onboardingResponse = await fetch(getApiUrl(API_ENDPOINTS.ONBOARDING_STATUS), {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ email })
            });

            if (onboardingResponse.ok) {
              const onboardingData = await onboardingResponse.json();
              console.log('🔍 Onboarding status:', onboardingData);

              // Store user_id in localStorage for pages that need it
              if (onboardingData?.user_id) {
                localStorage.setItem('user_id', onboardingData.user_id);
              }

              if (onboardingData?.is_admin) {
                console.log('🛡️ Onboarding identifies admin access, redirecting directly to dashboard');
                localStorage.setItem('is_admin', 'true');
                router.push('/dashboard');
                return;
              }

              const redirectPath = getOnboardingRedirectPath(onboardingData, userId);
              if (onboardingData.step === 'complete') {
                console.log('✅ Onboarding complete, redirecting to feed');
              }
              router.push(redirectPath);
            } else {
              console.warn('Could not check onboarding status; opening the member feed.');
              router.push('/feed');
            }
          } catch {
            console.warn('Error checking onboarding status; opening the member feed.');
            router.push('/feed');
          }
      } else {
        if (response.status === 403 && data.email_verification_required && !data.email_verified) {
          const params = new URLSearchParams({
            email: (data.email || email).trim().toLowerCase()
          });
          router.push(`/auth/check-email?${params.toString()}`);
          return;
        }

        setError(data.error || 'Invalid email or password');
        // Clear ALL user-related data on failed login
        localStorage.removeItem('user_id');
        localStorage.removeItem('is_admin');
        localStorage.removeItem('user_email');
        // Clear all profile caches from sessionStorage
        Object.keys(sessionStorage).forEach(key => {
          if (key.startsWith('profile_')) {
            sessionStorage.removeItem(key);
            sessionStorage.removeItem(`${key}_timestamp`);
          }
        });
        console.log('🧹 Cleared all user data on failed login');
        posthog.capture('login_failed', { email: email.trim().toLowerCase() });
      }
    } catch (error) {
      posthog.captureException(error);
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="flex justify-between items-center px-6 py-4">
        {/* Logo */}
        <div className="flex items-center">
          <Image
            src="/assets/mmlogox.png"
            alt="Logo"
            width={40}
            height={35}
            className="h-auto w-10"
          />
        </div>
        
      </div>

      {/* Main Content */}
      <div className="flex justify-center items-center px-6 py-8">
        <div className="w-full max-w-md">
          {/* Form Card */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-lg p-8">
            <h1 className="text-2xl font-semibold text-gray-900 mb-6 text-center">
              Login
            </h1>

            {error && (
              <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Email Field */}
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-900 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 bg-white placeholder-gray-400"
                  placeholder="Enter your email"
                  required
                  disabled={loading}
                />
              </div>

              {/* Password Field */}
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-900 mb-2">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 bg-white placeholder-gray-400"
                    placeholder="Enter your password"
                    required
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                    disabled={loading}
                  >
                    {showPassword ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.5 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Continue Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#672DB7] text-white py-3 px-4 rounded-md font-medium hover:bg-[#5a2a9e] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Logging in...
                  </div>
                ) : (
                  'Continue'
                )}
              </button>
            </form>

            {/* Additional Links */}
            <div className="mt-6 text-center">
              <a href="/auth/forgot-password" className="text-sm text-[#672DB7] hover:underline">
                Forgot password?
              </a>
            </div>
            
            <div className="mt-4 text-center">
              <span className="text-sm text-gray-600">
                Don&apos;t have an account?{' '}
                <a href="/auth/register" className="text-[#672DB7] hover:underline font-medium">
                  Sign up
                </a>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 
