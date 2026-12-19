'use client';

import Image from 'next/image';
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getApiUrl, API_ENDPOINTS } from '@/config/api';
import CharCounter from '@/components/CharCounter';
import PlacesHttpAutocomplete from '@/components/PlacesHttpAutocomplete';
import { MAX_BIO_CHARS, MAX_TAGLINE_CHARS } from '@/services/api';
import { isOverLimit, overLimitMessage } from '@/utils/textLimits';
import posthog from 'posthog-js';
import InfoTip from '@/components/InfoTip';
import { LOG_OUT_ERROR, logOut } from '@/utils/logOut';

type SavedUser = {
  email?: string; username?: string; first_name?: string; last_name?: string;
  tagline?: string | null; date_of_birth?: string | null; height?: number | null;
  from_location?: string | null; live?: string | null; bio?: string | null;
};

/** The form's fields from an account that already went through this step. Height is stored in
 *  cm and shown as feet and inches; the date is stored YYYY-MM-DD and typed MM/DD/YYYY. */
function savedDetailsFrom(user: SavedUser) {
  let heightDigits = '';
  let height = '';
  if (user.height) {
    const totalInches = Math.round(user.height / 2.54);
    const feet = Math.floor(totalInches / 12);
    const inches = totalInches % 12;
    if (feet >= 4 && feet <= 7) {
      heightDigits = `${feet}${inches}`;
      height = `${feet}' ${inches}"`;
    }
  }
  const dob = /^(\d{4})-(\d{2})-(\d{2})$/.exec(user.date_of_birth || '');
  return {
    heightDigits,
    form: {
      fullName: [user.first_name, user.last_name].filter(Boolean).join(' '),
      // Signup sets the username to the email until this step picks a real one.
      username: user.username && user.username !== user.email ? user.username : '',
      tagline: user.tagline || '',
      dateOfBirth: dob ? `${dob[2]}/${dob[3]}/${dob[1]}` : '',
      height,
      from: user.from_location || '',
      live: user.live || '',
      bio: user.bio || '',
    },
  };
}

export default function PersonalDetailsPage() {
  const [formData, setFormData] = useState({
    fullName: '',
    username: '',
    tagline: '',
    dateOfBirth: '',
    height: '',
    from: '',
    live: 'Austin',
    bio: ''
  });
  const [userCredentials, setUserCredentials] = useState({
    user_id: '',
    email: ''
  });
  const [heightDigits, setHeightDigits] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  // Soft caps: over-limit text is typeable so the counter can flag it, but it blocks Continue.
  const taglineOverLimit = isOverLimit(formData.tagline, MAX_TAGLINE_CHARS);
  const bioOverLimit = isOverLimit(formData.bio, MAX_BIO_CHARS);

  const formatHeightDisplay = (digits: string) => {
    if (!digits) return '';
    if (digits.length === 1) {
      return digits;
    }

    const feet = parseInt(digits.charAt(0), 10);
    const inchesDigits = digits.slice(1);
    if (Number.isNaN(feet)) {
      return digits;
    }

    if (!inchesDigits) {
      return `${feet}`;
    }

    const inches = parseInt(inchesDigits, 10);
    if (Number.isNaN(inches) || inches > 11) {
      return digits;
    }

    return `${feet}' ${inches}"`;
  };

  // Extract user data from URL parameters or localStorage
  useEffect(() => {
    const user_id = searchParams.get('user_id') || localStorage.getItem('user_id');
    const email = searchParams.get('email');

    if (!user_id) {
      // No user_id anywhere — redirect to register
      router.push('/auth/register');
      return;
    }

    if (email) {
      setUserCredentials({ user_id, email });
    } else {
      // Returning user (e.g. from introcard back button): load their account and fill the
      // form with what they already saved, instead of showing it blank.
      setUserCredentials(prev => ({ ...prev, user_id }));
      fetch(getApiUrl(`/users/${user_id}/`))
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (!data) return;
          if (data.email) {
            setUserCredentials({ user_id, email: data.email });
          }
          const saved = savedDetailsFrom(data);
          if (saved.heightDigits) setHeightDigits(prev => prev || saved.heightDigits);
          setFormData(prev => {
            const next = { ...prev };
            for (const key of Object.keys(saved.form) as (keyof typeof prev)[]) {
              const value = saved.form[key];
              // Keep anything already typed; 'live' starts as Austin, so a saved city replaces that.
              if (value && (!prev[key] || (key === 'live' && prev.live === 'Austin'))) next[key] = value;
            }
            return next;
          });
        })
        .catch(() => {});
    }
  }, [searchParams, router]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    
    // Special handling for height field
    if (name === 'height') {
      const cleanedDigits = value.replace(/\D/g, '');
      const previousDigits = heightDigits;
      const previousFormatted = formatHeightDisplay(previousDigits);

      if (!cleanedDigits) {
        setHeightDigits('');
        setFormData(prev => ({
          ...prev,
          height: ''
        }));
        return;
      }

      if (!/[4-7]/.test(cleanedDigits.charAt(0))) {
        return;
      }

      let nextDigits = cleanedDigits.slice(0, 3);

      if (
        value.length < previousFormatted.length &&
        nextDigits === previousDigits &&
        previousDigits.length > 0
      ) {
        nextDigits = previousDigits.slice(0, -1);
      }

      if (!nextDigits) {
        setHeightDigits('');
        setFormData(prev => ({
          ...prev,
          height: ''
        }));
        return;
      }

      const feet = parseInt(nextDigits.charAt(0), 10);
      const inchesDigits = nextDigits.slice(1);

      if (Number.isNaN(feet)) {
        return;
      }

      if (inchesDigits.length > 0) {
        const inches = parseInt(inchesDigits, 10);
        if (Number.isNaN(inches) || inches > 11) {
          setFormData(prev => ({
            ...prev,
            height: formatHeightDisplay(previousDigits)
          }));
          return;
        }
      }

      setHeightDigits(nextDigits);
      setFormData(prev => ({
        ...prev,
        height: formatHeightDisplay(nextDigits)
      }));
      return;
    }
    
    // Special handling for date of birth field
    if (name === 'dateOfBirth') {
      // Remove all non-numeric characters
      const numericValue = value.replace(/\D/g, '');
      
      // Limit to 8 digits (MMDDYYYY)
      const limitedValue = numericValue.slice(0, 8);
      
      // Always format as much as we can
      let formattedDate = '';
      
      if (limitedValue.length >= 1) {
        formattedDate = limitedValue.slice(0, 2); // Month
      }
      
      if (limitedValue.length >= 3) {
        formattedDate += '/' + limitedValue.slice(2, 4); // Day
      }
      
      if (limitedValue.length >= 5) {
        formattedDate += '/' + limitedValue.slice(4, 8); // Year
      }
      
      setFormData(prev => ({
        ...prev,
        [name]: formattedDate
      }));
      return;
    }
    
    // Handle other fields normally
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const [acceptedTermsAndPrivacy, setAcceptedTermsAndPrivacy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!acceptedTermsAndPrivacy) {
      setError('Accept the Terms of Service and Privacy Policy to continue.');
      return;
    }

    // Ensure credentials are loaded
    if (!userCredentials.email || !userCredentials.user_id) {
      setError('Account information not loaded. Please try again.');
      return;
    }

    // Basic validation
    if (!formData.fullName || !formData.username || !formData.dateOfBirth || !formData.from || !formData.live) {
      setError('Please fill in all required fields');
      return;
    }

    if (taglineOverLimit) {
      setError(overLimitMessage('Tagline', MAX_TAGLINE_CHARS));
      return;
    }

    if (bioOverLimit) {
      setError(overLimitMessage('About Me', MAX_BIO_CHARS));
      return;
    }

    // Validate date of birth format (MM/DD/YYYY)
    const dateRegex = /^\d{2}\/\d{2}\/\d{4}$/;
    if (!dateRegex.test(formData.dateOfBirth)) {
      setError('Please enter a valid date in MM/DD/YYYY format');
      return;
    }

    // Validate date values
    const [month, day, year] = formData.dateOfBirth.split('/').map(Number);
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > new Date().getFullYear()) {
      setError('Please enter a valid date');
      return;
    }

    // Same 18-80 range the server enforces.
    const today = new Date();
    const age = today.getFullYear() - year - ((today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day)) ? 1 : 0);
    if (age < 18) {
      setError('You must be at least 18 years old');
      return;
    }
    if (age > 80) {
      setError('You must be 80 years old or younger');
      return;
    }

    setLoading(true);

    // Convert MM/DD/YYYY to YYYY-MM-DD for backend
    const backendDateFormat = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
    
    console.log('📅 Date conversion:', {
      original: formData.dateOfBirth,
      converted: backendDateFormat
    });

    // Prepare user data for API call
    const userData = {
      user_id: userCredentials.user_id,
      full_name: formData.fullName,
      accept_terms_and_privacy: acceptedTermsAndPrivacy,
      username: formData.username,
      tagline: formData.tagline,
      date_of_birth: backendDateFormat,
      height: formData.height,
      from: formData.from,
      live: formData.live,
      bio: formData.bio
    };

    try {
      // Make API call to update personal details
      const apiUrl = getApiUrl(API_ENDPOINTS.PERSONAL_DETAILS);
      console.log('🌐 Making API call to:', apiUrl);
      console.log('📤 Request data:', userData);
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userData)
      });

      const data = await response.json();

      if (response.ok) {
        posthog.capture('personal_details_completed');
        // Redirect to add photo page with user_id
        const params = new URLSearchParams({
          user_id: userCredentials.user_id
        });
        router.push(`/auth/add-photo?${params.toString()}`);
      } else {
        setError(data.error || 'Failed to save personal details');
      }
    } catch (error) {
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
            height={40}
            className="w-10 h-10"
          />
        </div>
        
        {/* Log out button */}
        <button
          onClick={async () => {
            try {
              await logOut();
              localStorage.clear();
              sessionStorage.clear();
              router.push('/auth/login');
            } catch {
              alert(LOG_OUT_ERROR);
            }
          }}
          className="text-sm text-gray-600 hover:text-gray-900 font-medium transition-colors cursor-pointer"
        >
          Log out
        </button>
      </div>

      {/* Main Content */}
      <div className="flex justify-center items-center px-6 py-8">
        <div className="w-full max-w-md">
          {/* Form Card */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-lg p-8">
            <h1 className="text-2xl font-semibold text-gray-900 mb-6 text-center">
              Finish creating account
            </h1>

            {error && (
              <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" style={{ opacity: userCredentials.email ? 1 : 0.6 }}>
              {/* Display Name Field */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <label htmlFor="fullName" className="block text-sm font-medium text-gray-900">
                    Display Name
                  </label>
                  <InfoTip
                    label="More information"
                    placement="top"
                    align="center"
                    panelClassName="w-max"
                    trigger={
                      <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    }
                  >
                    This can&apos;t be changed later.
                  </InfoTip>
                </div>
                <input
                  type="text"
                  id="fullName"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 bg-white placeholder-gray-400"
                  placeholder="Enter your display name"
                  required
                  disabled={loading}
                />
              </div>

              {/* Username Field */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <label htmlFor="username" className="block text-sm font-medium text-gray-900">
                    Username
                  </label>
                  <InfoTip
                    label="More information"
                    placement="top"
                    align="center"
                    panelClassName="w-max"
                    trigger={
                      <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    }
                  >
                    This can&apos;t be changed later.
                  </InfoTip>
                </div>
                <input
                  type="text"
                  id="username"
                  name="username"
                  value={formData.username}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 bg-white placeholder-gray-400"
                  placeholder="Enter username"
                  required
                  disabled={loading}
                />
              </div>

              {/* Tagline Field */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="tagline" className="block text-sm font-medium text-gray-900">
                    Tag line
                  </label>
                  <div className="flex items-center gap-2">
                    <InfoTip
                      label="More information"
                      placement="top"
                      align="center"
                      panelClassName="w-max"
                      trigger={
                        <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      }
                    >
                      A short, catchy phrase that describes you or what you&apos;re looking for
                    </InfoTip>
                    <CharCounter value={formData.tagline} max={MAX_TAGLINE_CHARS} warnAt={5} />
                  </div>
                </div>
                <input
                  type="text"
                  id="tagline"
                  name="tagline"
                  value={formData.tagline}
                  onChange={handleInputChange}
                  aria-invalid={taglineOverLimit}
                  className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:border-transparent text-gray-900 bg-white placeholder-gray-400 ${
                    taglineOverLimit ? 'border-red-400 focus:ring-red-500' : 'border-gray-300 focus:ring-purple-500'
                  }`}
                  placeholder="Write a short tagline"
                  disabled={loading}
                />
              </div>

              {/* Date of Birth Field */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <label htmlFor="dateOfBirth" className="block text-sm font-medium text-gray-900">
                    Date of Birth
                  </label>
                  <InfoTip
                    label="More information"
                    placement="top"
                    align="center"
                    panelClassName="w-max"
                    trigger={
                      <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    }
                  >
                    This can&apos;t be changed later.
                  </InfoTip>
                </div>
                <input
                  type="text"
                  id="dateOfBirth"
                  name="dateOfBirth"
                  value={formData.dateOfBirth}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 bg-white placeholder-gray-400"
                  placeholder="MM/DD/YYYY"
                  maxLength={10}
                  required
                  disabled={loading}
                />
         
              </div>

              {/* Height Field */}
              <div>
                <label htmlFor="height" className="block text-sm font-medium text-gray-900 mb-2">
                  Height (Optional)
                </label>
                <input
                  type="text"
                  id="height"
                  name="height"
                  value={formData.height}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 bg-white placeholder-gray-400"
                  placeholder="Enter height in feet and inches"
                  maxLength={6}
                  disabled={loading}
                />
             
              </div>

              {/* Home Town Field */}
              <div>
                <label htmlFor="from" className="block text-sm font-medium text-gray-900 mb-2">
                  Home Town
                </label>
                <PlacesHttpAutocomplete
                  value={formData.from}
                  onChange={(value) => setFormData((prev) => ({ ...prev, from: value }))}
                  placeholder="Where are you originally from?"
                  className="w-full"
                  disabled={loading}
                  apiKey={process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY}
                />
              </div>

              {/* Live Field */}
              <div>
                <label htmlFor="live" className="block text-sm font-medium text-gray-900 mb-2">
                  Live
                </label>
                <select
                  id="live"
                  name="live"
                  value={formData.live}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 bg-white"
                  disabled={loading}
                  required
                >
                  <option value="" disabled>
                    Select your city
                  </option>
                  {[
                    'Austin',
                    'Cedar Park',
                    'Georgetown',
                    'Hutto',
                    'Kyle',
                    'Leander',
                    'Manor',
                    'Pflugerville',
                    'Round Rock',
                    'San Marcos',
                  ].map((city) => (
                    <option key={city} value={city}>
                      {city}
                    </option>
                  ))}
                </select>
              </div>

              {/* About Me Field (stored as `bio`) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="bio" className="block text-sm font-medium text-gray-900">
                    About Me
                  </label>
                  <CharCounter value={formData.bio} max={MAX_BIO_CHARS} />
                </div>
                <textarea
                  id="bio"
                  name="bio"
                  value={formData.bio}
                  onChange={handleInputChange}
                  rows={3}
                  aria-invalid={bioOverLimit}
                  className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:border-transparent text-gray-900 bg-white placeholder-gray-400 resize-none ${
                    bioOverLimit ? 'border-red-400 focus:ring-red-500' : 'border-gray-300 focus:ring-purple-500'
                  }`}
                  placeholder="Tell us about yourself..."
                  disabled={loading}
                />
              </div>

              {/* Continue Button */}
              <div className="flex items-start gap-3 rounded-md bg-purple-50 px-3 py-3 text-sm text-gray-800">
                <input
                  id="accept-terms-and-privacy"
                  type="checkbox"
                  required
                  checked={acceptedTermsAndPrivacy}
                  onChange={event => setAcceptedTermsAndPrivacy(event.target.checked)}
                  disabled={loading}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#672DB7]"
                />
                <label htmlFor="accept-terms-and-privacy">
                  I agree to the{' '}
                  <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#672DB7] underline">Terms of Service</a>
                  {' '}and{' '}
                  <a href="/privacy" target="_blank" rel="noopener noreferrer" className="font-semibold text-[#672DB7] underline">Privacy Policy</a>.
                </label>
              </div>
              <button
                type="submit"
                disabled={loading || !userCredentials.email || !acceptedTermsAndPrivacy || taglineOverLimit || bioOverLimit}
                className="w-full bg-[#672DB7] text-white py-3 px-4 rounded-md font-medium hover:bg-[#5a2a9e] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed mt-6 cursor-pointer"
              >
                {loading ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Saving...
                  </div>
                ) : (
                  'Continue'
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
