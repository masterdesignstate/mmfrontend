'use client';

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import ReactSlider from 'react-slider';
import { apiService, MAX_LIKE_NOTE_CHARS, type AnswerExclusion, type ApiUser, type CompatibilityResult, type SavedResultFilter } from '@/services/api';
import {
  COMPATIBILITY_TYPES,
  DEFAULT_RESULTS_FILTERS,
  FULL_COMPATIBILITY_RANGE,
  isFullCompatibilityRange,
  MAX_SAVED_RESULT_FILTERS,
  MAX_SAVED_RESULT_FILTER_NAME,
  isDefaultResultsFilters,
  normalizeResultsFilters,
  readStoredResultsFilters,
  sameResultsFilters,
  writeStoredResultsFilters,
  type CompatibilityType,
  type FilterRange,
  type ResultsFilters,
} from '@/constants/resultsFilters';
import { getApiUrl, API_ENDPOINTS } from '@/config/api';
import CharCounter from '@/components/CharCounter';
import ExcludedQuestionsSection from '@/components/ExcludedQuestionsSection';
import HamburgerMenu from '@/components/HamburgerMenu';
import InfoTip from '@/components/InfoTip';
import NavLogo from '@/components/NavLogo';
import MatchCelebration from '@/components/MatchCelebration';
import ProtectedPageGate from '@/components/ProtectedPageGate';
import { useDismissOnOutside } from '@/hooks/useDismissOnOutside';
import { rememberProfileSearchGrant } from '@/utils/profileSearchGrant';
import { getDistance } from '@/utils/distance';
import { isOverLimit } from '@/utils/textLimits';
import posthog from 'posthog-js';

const DualRangeSlider = ({ min, max, value, onChange, label, unit = '', icon, onClear, inCard = false }: {
  min: number;
  max: number;
  value: { min: number; max: number };
  onChange: (value: { min: number; max: number }) => void;
  label: string;
  unit?: string;
  icon?: React.ReactNode;
  inCard?: boolean;
  onClear: () => void;
}) => {
  const [sliderValues, setSliderValues] = useState<[number, number]>([value.min, value.max]);
  const [sliderKey, setSliderKey] = useState(0);
  const sliderValuesRef = useRef(sliderValues);

  useEffect(() => {
    sliderValuesRef.current = sliderValues;
  }, [sliderValues]);

  useEffect(() => {
    if (value.min !== sliderValuesRef.current[0] || value.max !== sliderValuesRef.current[1]) {
      const next: [number, number] = [value.min, value.max];
      sliderValuesRef.current = next;
      setSliderValues(next);
      setSliderKey(prev => prev + 1);
    }
  }, [value.min, value.max]);

  return (
    <div className={inCard ? 'pt-4 pb-5' : 'mb-6 rounded-2xl ring-1 ring-purple-200/70 bg-gradient-to-br from-purple-50/60 to-white p-4 pb-8 sm:p-5 sm:pb-9 shadow-sm'}>
      <div className={`flex items-center gap-2.5 ${inCard ? 'mb-1' : 'mb-4'}`}>
        {icon && (
          <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
            {icon}
          </span>
        )}
        {inCard ? (
          <h4 className="text-sm font-semibold text-purple-900">{label}{unit ? ` (${unit})` : ''}</h4>
        ) : (
          <h3 className="text-base font-semibold bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">{label}{unit ? ` (${unit})` : ''}</h3>
        )}
        {(value.min !== min || value.max !== max) && (
          <button type="button" aria-label={`Clear ${label}`} className="ml-auto text-sm font-semibold text-[#672DB7] hover:underline" onClick={onClear}>
            Clear
          </button>
        )}
      </div>

      {/* Slider */}
      <div className="flex items-center gap-3 mb-2 w-full">
        <div className="flex-1 relative min-w-0 max-w-full overflow-visible">
      <ReactSlider
        key={`${label}-${sliderKey}`}
        className="range-slider"
        thumbClassName="range-slider__thumb"
        trackClassName="range-slider__track"
        defaultValue={sliderValues}
        pearling
            minDistance={0}
        min={min}
        max={max}
        step={1}
        ariaLabel={[`${label} minimum`, `${label} maximum`]}
            ariaValuetext={(state) => `${label} value ${state.valueNow}`}
        renderThumb={(props, state) => {
          const { key, ...restProps } = props;
              return (
                <div key={key} {...restProps}>
                  <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 text-sm text-gray-600 whitespace-nowrap">
                    {state.valueNow}
                  </div>
                </div>
              );
        }}
        onChange={(vals) => setSliderValues(vals as [number, number])}
        onAfterChange={(vals) => onChange({ min: vals[0], max: vals[1] })}
      />
        </div>
      </div>

      <style jsx global>{`
        .range-slider {
          width: calc(100% - 24px);
          height: 28px;
          position: relative;
          overflow: visible;
          margin: 0 12px;
        }

        .range-slider .range-slider__track {
          top: 50%;
          margin-top: -4px;
          height: 8px;
          border-radius: 9999px;
          background: #e5e7eb;
        }

        .range-slider .range-slider__track.range-slider__track-1 {
          background: #7C3AED;
        }

        .range-slider .range-slider__thumb {
          height: 24px;
          width: 24px;
          border-radius: 50%;
          background: #ffffff;
          border: none;
          box-shadow: 0 3px 10px rgba(45, 35, 66, 0.25);
          cursor: grab;
          top: 50%;
          transform: translateY(-50%);
          outline: none;
          z-index: 1;
          position: absolute;
        }

        .range-slider .range-slider__thumb:active {
          cursor: grabbing;
        }
      `}</style>
    </div>
  );
};

interface ResultProfile {
  id: string;
  user: ApiUser;
  compatibility: CompatibilityResult;
  compatibilityNonRequired?: CompatibilityResult;
  profileSearchGrant?: string;
  missingRequired?: boolean;
  theirMissingRequired?: boolean;
  status: 'approved' | 'liked' | 'matched';
  isLiked: boolean;
  isMatched: boolean;
  /** They liked the viewer — true whether or not the viewer has liked them back. */
  likedMe?: boolean;
  /** They approved the viewer. */
  approvedMe?: boolean;
  tags: string[]; // Add tags to the interface
}

const DEFAULT_AVATAR = '/assets/usxr.png';

const COMPATIBILITY_TYPE_MAP: Record<string, string> = {
  overall: 'overall_compatibility',
  compatible_with_me: 'compatible_with_me',
  im_compatible_with: 'im_compatible_with'
};

const COMPATIBILITY_TYPE_LABELS: Record<string, string> = {
  overall: 'Overall',
  compatible_with_me: 'My Preferences',
  im_compatible_with: 'Their Preferences'
};

const REQUIRED_TAG_LABELS: Record<string, string> = {
  Required: 'My Complete',
  Pending: 'My Pending',
  'Their Required': 'Their Complete',
  'Their Pending': 'Their Pending'
};

const FILTER_TAG_LABELS: Record<string, string> = {
  Hide: 'Hidden',
  Hidden: 'Hidden'
};

const getFilterTagLabel = (tag: string) => REQUIRED_TAG_LABELS[tag] ?? FILTER_TAG_LABELS[tag] ?? tag;

const EXCLUSIVE_REQUIRED_TAGS: Record<string, string[]> = {
  Required: ['Pending'],
  Pending: ['Required'],
  'Their Required': ['Their Pending'],
  'Their Pending': ['Their Required']
};

type ResultStatusKind = 'matched' | 'liked' | 'approved' | 'approve';

const HeartGlyph = ({
  filled,
  className,
}: {
  filled: boolean;
  className: string;
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className={className}
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth={filled ? 0 : 2.25}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 21.2l-1.45-1.31C5.42 15.25 2 12.16 2 8.38 2 5.29 4.42 3 7.5 3c1.73 0 3.4.81 4.5 2.08C13.1 3.81 14.77 3 16.5 3 19.58 3 22 5.29 22 8.38c0 3.78-3.42 6.87-8.55 11.51L12 21.2z" />
  </svg>
);

const ResultStatusGlyph = ({ status }: { status: ResultStatusKind }) => {
  switch (status) {
    case 'matched':
      return <HeartGlyph filled className="h-5 w-5 sm:h-6 sm:w-6 text-[#672DB7] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]" />;
    case 'liked':
      return <HeartGlyph filled className="h-5 w-5 sm:h-6 sm:w-6 text-[#EF4444] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]" />;
    case 'approved':
      return <HeartGlyph filled={false} className="h-5 w-5 sm:h-6 sm:w-6 text-[#EF4444] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]" />;
    default:
      return (
        <Image
          src="/assets/check2.png"
          alt=""
          width={25}
          height={23}
          className="h-[18px] w-auto drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)] sm:h-[23px]"
        />
      );
  }
};

const normalizeExclusiveRequiredTags = (tags: string[]) => {
  const normalized: string[] = [];

  tags.forEach((tag) => {
    const exclusiveTags = EXCLUSIVE_REQUIRED_TAGS[tag] ?? [];
    const nextTags = normalized.filter((currentTag) => currentTag !== tag && !exclusiveTags.includes(currentTag));
    nextTags.push(tag);
    normalized.splice(0, normalized.length, ...nextTags);
  });

  return normalized;
};

// Generate dummy profiles (fallback only)

// Card Progress Border Component
/**
 * The ring colour for each card state, and the words that go with it.
 *
 * Kept together so the legend below the search bar cannot drift from the rings it explains —
 * the colours previously had no explanation anywhere in the UI at all.
 */
const CARD_VARIANTS = {
  default: {
    label: 'Standard',
    description: 'Overall compatibility',
    swatch: '#672DB7',
    stops: ['#A855F7', '#8B5CF6', '#7C3AED', '#672DB7', '#5B21B6'],
  },
  complete: {
    label: 'Complete',
    description: 'Answered all required questions',
    swatch: '#2563EB',
    stops: ['#60A5FA', '#3B82F6', '#2563EB', '#1D4ED8', '#1E40AF'],
  },
  pending: {
    label: 'Pending',
    description: 'Has not answered all required questions',
    swatch: '#F97316',
    stops: ['#FDBA74', '#FB923C', '#F97316', '#EA580C', '#C2410C'],
  },
} as const;

type CardVariant = keyof typeof CARD_VARIANTS;

/** A small coloured dot, used wherever a tooltip names a ring colour. */
const RingDot = ({ variant }: { variant: CardVariant }) => (
  <span
    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
    style={{ backgroundColor: CARD_VARIANTS[variant].swatch }}
    aria-hidden="true"
  />
);

/**
 * Explains the blue and orange rings without a legend row: a single "?" bubble next to the
 * Results heading, the same trigger used for every other explanation on the site. The
 * earlier row of swatches under the search bar read as extra chrome and did not match.
 */
const RingKeyTip = ({ variants }: { variants: CardVariant[] }) => (
  <InfoTip label="What the ring colours mean" align="left">
    <div className="space-y-2">
      {(['complete', 'pending'] as const)
        .filter(variant => variants.includes(variant))
        .map(variant => (
          <div key={variant} className="flex items-start gap-2">
            <span className="mt-1 flex shrink-0">
              <RingDot variant={variant} />
            </span>
            <span>
              <span className="font-semibold">{CARD_VARIANTS[variant].label}:</span>{' '}
              {CARD_VARIANTS[variant].description}
            </span>
          </div>
        ))}
    </div>
  </InfoTip>
);

interface VariantContext {
  appliedTags: string[];
  appliedRequiredOnly: boolean;
  appliedRequiredScope: 'my' | 'their';
}

/**
 * Which ring a card gets. Lifted out of the render so the legend can be built from the same
 * rule — otherwise the two could disagree about what is on screen.
 *
 * Required scope active = the required filter or any Required/Pending tag is applied.
 * Within scope: missing required -> 'pending' (orange); otherwise -> 'complete' (blue).
 * Outside scope -> 'default' (purple).
 */
const getCardVariant = (
  profile: Pick<ResultProfile, 'missingRequired' | 'theirMissingRequired'>,
  { appliedTags, appliedRequiredOnly, appliedRequiredScope }: VariantContext
): CardVariant => {
  const hasPendingTag = appliedTags.includes('Pending');
  const hasRequiredTag = appliedTags.includes('Required');
  const hasTheirPendingTag = appliedTags.includes('Their Pending');
  const hasTheirRequiredTag = appliedTags.includes('Their Required');
  const scopeMissing = appliedRequiredScope === 'their' ? profile.theirMissingRequired : profile.missingRequired;

  const isPending =
    hasPendingTag ||
    hasTheirPendingTag ||
    (appliedRequiredOnly && scopeMissing && !hasRequiredTag && !hasTheirRequiredTag);
  const inRequiredScope =
    appliedRequiredOnly || hasRequiredTag || hasPendingTag || hasTheirRequiredTag || hasTheirPendingTag;

  return isPending ? 'pending' : inRequiredScope ? 'complete' : 'default';
};

const CardWithProgressBorder = ({
  percentage,
  variant = 'default',
  children
}: {
  percentage: number;
  variant?: 'default' | 'pending' | 'complete';
  children: React.ReactNode;
}) => {
  const borderWidth = 4; // Slightly thicker border
  // Conic-gradient stops for each variant. Curve (0.9 / 1.8 / 2.7 / 3.6) is shared
  // so the progress sweep looks identical regardless of color.
  const stops = CARD_VARIANTS[variant].stops;
  const gradient = `conic-gradient(from -90deg,
            ${stops[0]} 0deg,
            ${stops[1]} ${percentage * 0.9}deg,
            ${stops[2]} ${percentage * 1.8}deg,
            ${stops[3]} ${percentage * 2.7}deg,
            ${stops[4]} ${percentage * 3.6}deg,
            ${stops[4]} ${percentage * 3.6 + 2}deg,
            #d1d5db ${percentage * 3.6 + 3}deg,
            #d1d5db 360deg)`;

  return (
    <div className="relative p-1">
      {/* Progress border background */}
      <div
        className="absolute inset-0 rounded-2xl"
        style={{
          background: gradient,
        }}
      />

      {/* Inner content with proper spacing to create border effect */}
      <div className="relative bg-white rounded-2xl" style={{ margin: `${borderWidth}px` }}>
        {children}
      </div>
    </div>
  );
};

function ResultsPageContent() {
  const router = useRouter();
  const PAGE_SIZE = 15;
  const [profiles, setProfiles] = useState<ResultProfile[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilterModal, setShowFilterModal] = useState(false);
  // Exclusion edits made in the filter panel, keyed by answer id; saved on Apply.
  const [exclusionDrafts, setExclusionDrafts] = useState<Record<string, number[]>>({});
  const [exclusionRows, setExclusionRows] = useState<AnswerExclusion[]>([]);
  const [exclusionsLoaded, setExclusionsLoaded] = useState(false);
  const [exclusionError, setExclusionError] = useState('');
  const [applyFiltersError, setApplyFiltersError] = useState('');
  const [viewerId, setViewerId] = useState('');
  const [hasHydrated, setHasHydrated] = useState(false);
  // The last applied filters, stored per user. Read once; the server copy may replace them on mount.
  const [storedFilters] = useState<ResultsFilters | null>(() => readStoredResultsFilters());
  const storedFiltersActive = !!storedFilters && !isDefaultResultsFilters(storedFilters);
  const [filtersApplied, setFiltersApplied] = useState(storedFiltersActive);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [filteredTotalCount, setFilteredTotalCount] = useState<number | null>(null);
  const [hasNextPage, setHasNextPage] = useState(true);
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [sortOption, setSortOption] = useState<'compatibility' | 'distance' | 'age-asc' | 'age-desc' | 'recent'>('compatibility');
  const [showApprovalPopup, setShowApprovalPopup] = useState(false);
  const [popupUserName, setPopupUserName] = useState('');
  const [sortedProfiles, setSortedProfiles] = useState<ResultProfile[]>([]);

  const sortButtonRef = useRef<HTMLButtonElement>(null);
  const sortDropdownRef = useRef<HTMLDivElement>(null);
  const [showMatchCelebration, setShowMatchCelebration] = useState(false);
  const [matchCelebrationData, setMatchCelebrationData] = useState<{
    matchedUserId: string;
    matchedUserName: string;
    matchedUserPhoto: string;
  } | null>(null);
  const [celebratedMatches, setCelebratedMatches] = useState<Set<string>>(new Set());
  const [showNotePopup, setShowNotePopup] = useState(false);
  const [noteText, setNoteText] = useState('');
  const noteOverLimit = isOverLimit(noteText, MAX_LIKE_NOTE_CHARS);
  const [pendingLikeProfileId, setPendingLikeProfileId] = useState<string | null>(null);
  const [currentUserLive, setCurrentUserLive] = useState<string | null>(null);
  const [isApplyingFilters, setIsApplyingFilters] = useState(false);
  // Track which tags are actually applied (for color logic)
  const [appliedTags, setAppliedTags] = useState<string[]>(
    storedFiltersActive && storedFilters ? storedFilters.tags : []
  );
  // Snapshot of required-related filter state that the currently-displayed profiles correspond to.
  // Updated only when new results arrive — prevents card colors flipping before data refreshes.
  const [appliedRequiredOnly, setAppliedRequiredOnly] = useState<boolean>(false);
  const [appliedRequiredScope, setAppliedRequiredScope] = useState<'my' | 'their'>('my');
  /**
   * Which ring colours are actually on screen, and whether explaining them earns its space.
   *
   * The ring key appears only when a colour the user would not otherwise recognise is on
   * screen (Complete or Pending). An all-purple page, the default view, needs no key.
   */
  const ringKeyVariants = React.useMemo(() => {
    const visible = sortedProfiles.slice(0, visibleCount);
    if (visible.length === 0) return [];
    const present = new Set<CardVariant>(
      visible.map(profile =>
        getCardVariant(profile, { appliedTags, appliedRequiredOnly, appliedRequiredScope })
      )
    );
    if (present.size === 1 && present.has('default')) return [];
    return Array.from(present);
  }, [sortedProfiles, visibleCount, appliedTags, appliedRequiredOnly, appliedRequiredScope]);
  // Snapshots for the sort/filter pipeline so the visible cards don't reorder or
  // get distance-filtered until the newly-fetched profiles arrive.
  const [appliedDistance, setAppliedDistance] = useState<FilterRange>(
    storedFiltersActive && storedFilters ? storedFilters.distance : DEFAULT_RESULTS_FILTERS.distance
  );
  const [appliedCompatibilityType, setAppliedCompatibilityType] = useState<string>(
    storedFilters?.compatibilityType ?? DEFAULT_RESULTS_FILTERS.compatibilityType
  );
  const [appliedFiltersApplied, setAppliedFiltersApplied] = useState<boolean>(storedFiltersActive);
  const [searchField, setSearchField] = useState<'name' | 'username' | 'live' | 'bio'>('name');
  const [showSearchFieldDropdown, setShowSearchFieldDropdown] = useState(false);
  const searchFieldDropdownRef = useRef<HTMLDivElement>(null);
  const dismissSearchFieldDropdown = useCallback(() => setShowSearchFieldDropdown(false), []);
  useDismissOnOutside(searchFieldDropdownRef, showSearchFieldDropdown, dismissSearchFieldDropdown);
  const lastCompatibilityTypeRef = useRef<string>('');
  const isCheckingMatchesRef = useRef(false);
  const hasMountedRef = useRef(false);
  // Guards the search-refetch effect from firing on mount (the initial load
  // already happens elsewhere).
  const isInitialSearchMount = useRef(true);
  // A page that comes back short (an excluded person dropped, or a client-side
  // distance/hide filter) should be filled from the next page instead of leaving a gap.
  const backfillAttemptsRef = useRef(0);
  const backfillInFlightRef = useRef(false);

  // --- Timing diagnostics ---
  const mountTime = useRef(performance.now());
  const timingLog = useCallback((label: string, extra?: Record<string, unknown>) => {
    const elapsed = (performance.now() - mountTime.current).toFixed(0);
    console.log(`⏱️ [Results ${elapsed}ms] ${label}`, extra ?? '');
  }, []);

  const showFiltersApplied = hasHydrated && filtersApplied;

  const defaultFilters = DEFAULT_RESULTS_FILTERS;
  const [filters, setFilters] = useState<ResultsFilters>(storedFilters ?? DEFAULT_RESULTS_FILTERS);
  // Pending filters: edited in the modal, only committed to `filters` on Apply
  const [pendingFilters, setPendingFilters] = useState<ResultsFilters>(DEFAULT_RESULTS_FILTERS);
  const [savedFilterPresets, setSavedFilterPresets] = useState<SavedResultFilter[]>([]);
  const [presetError, setPresetError] = useState('');
  const [presetBusy, setPresetBusy] = useState(false);
  const [presetMenuId, setPresetMenuId] = useState<string | null>(null);
  const presetMenuRef = useRef<HTMLDivElement | null>(null);
  // Naming a new preset (no id) or renaming one (id set).
  const [presetNameDraft, setPresetNameDraft] = useState<{ id?: string; value: string } | null>(null);
  const latestFirstPageRequestRef = useRef(0);
  const [loadingTextIndex, setLoadingTextIndex] = useState(0);

  // Fetch tags for a specific user
  const fetchUserTags = async (userId: string): Promise<string[]> => {
    const currentUserId = localStorage.getItem('user_id');
    if (!currentUserId) return [];

    try {
      const response = await fetch(
        `${getApiUrl(API_ENDPOINTS.USER_RESULTS)}/user_tags/?user_id=${currentUserId}&result_user_id=${userId}`
      );

      if (response.ok) {
        const data = await response.json();
        return data.tags || [];
      } else {
        console.error(`Failed to fetch tags for user ${userId}, status:`, response.status);
      }
    } catch (error) {
      console.error('Error fetching tags for user:', userId, error);
    }
    return [];
  };

  // Everything other people have tagged the viewer with, in one request. Replaces a
  // per-card reverse lookup that only ran once the viewer had already liked someone, so
  // incoming interest was invisible until it was reciprocated.
  const fetchIncomingTags = async (currentUserId: string): Promise<Record<string, string[]>> => {
    try {
      const response = await fetch(
        `${getApiUrl(API_ENDPOINTS.USER_RESULTS)}/incoming_tags/?user_id=${currentUserId}`,
        { headers: { 'Content-Type': 'application/json' } }
      );
      if (!response.ok) return {};
      const data = await response.json();
      return (data.tags_by_user || {}) as Record<string, string[]>;
    } catch {
      return {};
    }
  };

  // Fetch tags for multiple users in parallel
  const fetchTagsForProfiles = async (profilesToTag: ResultProfile[]): Promise<ResultProfile[]> => {
    const currentUserId = localStorage.getItem('user_id');
    if (!currentUserId) return profilesToTag;

    try {
      const incoming = await fetchIncomingTags(currentUserId);

      const tagPromises = profilesToTag.map(async (profile) => {
        const tags = await fetchUserTags(profile.user.id);
        const normalizedTags = tags.map(t => t.toLowerCase());
        const hasLike = normalizedTags.includes('like');

        const theirTags = (incoming[profile.user.id] || []).map(tag => tag.toLowerCase());
        const likedMe = theirTags.includes('like');
        const approvedMe = theirTags.includes('approve');

        return {
          ...profile,
          tags,
          isLiked: hasLike,
          isMatched: hasLike && likedMe,
          likedMe,
          approvedMe,
        };
      });

      return await Promise.all(tagPromises);
    } catch (error) {
      console.error('Error fetching tags for profiles:', error);
      return profilesToTag;
    }
  };

  // Fetch compatible users from API
  // filtersOverride lets the caller pass freshly-committed filters so we don't
  // depend on stale closure values after a setState in the same tick.
  const fetchCompatibleUsers = async (page = 1, applyFilters = false, filtersOverride?: typeof filters) => {
    const activeFilters = filtersOverride ?? filters;
    const firstPageRequest = page === 1 ? ++latestFirstPageRequestRef.current : 0;

    try {
      setLoading(true);
      setError(null);

      const compatibilityTypeParam =
        COMPATIBILITY_TYPE_MAP[activeFilters.compatibilityType] || 'overall_compatibility';

      const params: {
        page: number;
        page_size: number;
        compatibility_type?: string;
        compatibility_ranges?: ResultsFilters['compatibilityRanges'];
        min_age?: number;
        max_age?: number;
        min_distance?: number;
        max_distance?: number;
        required_only?: boolean;
        required_scope?: 'my' | 'their';
        filter_required?: boolean;
        filter_pending?: boolean;
        filter_their_required?: boolean;
        filter_their_pending?: boolean;
        tags?: string[];
        user_id?: string;
        sort?: string;
        search?: string;
        search_field?: 'name' | 'username' | 'live' | 'bio';
      } = {
        page,
        page_size: PAGE_SIZE,
        compatibility_type: compatibilityTypeParam
      };

      // Add search parameters if search is active
      if (searchTerm.trim()) {
        params.search = searchTerm.trim();
        params.search_field = searchField;
      }

      // Separate "Required", "Pending", "Their Required", "Their Pending" tags from regular tags
      // These are now handled server-side for proper pagination
      const specialTags = ['Required', 'Pending', 'Their Required', 'Their Pending'];
      const regularTags = activeFilters.tags ? activeFilters.tags.filter((tag: string) => !specialTags.includes(tag)) : [];
      const hasRequiredTag = applyFilters && (activeFilters.tags?.includes('Required') || false);
      const hasPendingTag = applyFilters && (activeFilters.tags?.includes('Pending') || false);
      const hasTheirRequiredTag = applyFilters && (activeFilters.tags?.includes('Their Required') || false);
      const hasTheirPendingTag = applyFilters && (activeFilters.tags?.includes('Their Pending') || false);
      const hasAnyRequiredFilter = hasRequiredTag || hasPendingTag || hasTheirRequiredTag || hasTheirPendingTag;

      if (applyFilters) {
        // Only ranges the user actually narrowed. Sending the defaults made turning Required
        // on also apply age 18-80, which quietly dropped anyone older than 80 from the list.
        params.compatibility_ranges = activeFilters.compatibilityRanges;
        if (activeFilters.age.min !== defaultFilters.age.min) params.min_age = activeFilters.age.min;
        if (activeFilters.age.max !== defaultFilters.age.max) params.max_age = activeFilters.age.max;
        if (activeFilters.distance.min !== defaultFilters.distance.min) params.min_distance = activeFilters.distance.min;
        if (activeFilters.distance.max !== defaultFilters.distance.max) params.max_distance = activeFilters.distance.max;
        // Enable required_only if Required/Pending/Their Required/Their Pending tags are selected OR if the toggle is on
        // This ensures missing_required and their_missing_required are calculated so we can filter properly
        params.required_only = activeFilters.requiredOnly || hasAnyRequiredFilter;
        // If requiredOnly is enabled OR Required/Pending tags are selected, sort by required compatibility
        // When "Their Required" or "Their Pending" tag is selected, always use their scope so backend returns/sorts by their-required logic
        if (params.required_only) {
          const useTheirScope = hasTheirRequiredTag || hasTheirPendingTag || (activeFilters.requiredScope ?? 'my') === 'their';
          params.required_scope = useTheirScope ? 'their' : 'my';
          if (useTheirScope) {
            params.sort = 'required_im_compatible_with';
          } else {
            params.sort = `required_${compatibilityTypeParam}`;
          }
        }

        // Send filter parameters to backend for server-side filtering (ensures proper pagination)
        if (hasRequiredTag) params.filter_required = true;
        if (hasPendingTag) params.filter_pending = true;
        if (hasTheirRequiredTag) params.filter_their_required = true;
        if (hasTheirPendingTag) params.filter_their_pending = true;

        // Add only regular tag filters to backend (exclude Required/Pending)
        if (regularTags.length > 0) {
          params.tags = regularTags;
        }

        // Add user_id for proper filtering
        const currentUserId = localStorage.getItem('user_id');
        if (currentUserId) {
          params.user_id = currentUserId;
        }

      } else {
        const currentUserId = localStorage.getItem('user_id');
        if (currentUserId) {
          params.user_id = currentUserId;
        }
      }

      const isFilteringForHide = applyFilters && (activeFilters.tags.includes('Hide') || activeFilters.tags.includes('Hidden'));
      const loadFilteredPage = async (pageNumber: number) => {
        const response = await apiService.getCompatibleUsers({ ...params, page: pageNumber });
        const transformedProfiles: ResultProfile[] = response.results.map((item) => ({
          id: item.user.id,
          user: item.user,
          compatibility: item.compatibility,
          compatibilityNonRequired: item.compatibility_non_required,
          profileSearchGrant: item.profile_search_grant,
          missingRequired: Boolean(item.missing_required),
          theirMissingRequired: Boolean(item.their_missing_required),
          status: 'approved',
          isLiked: false,
          isMatched: false,
          tags: []
        }));
        let filtered = await fetchTagsForProfiles(transformedProfiles);
        if (isFilteringForHide) {
          filtered = filtered.filter(profile => profile.tags.map(tag => tag.toLowerCase()).includes('hide'));
        }
        return {
          filtered,
          hasNext: response.has_next || false,
          total: response.total_count || response.count,
        };
      };

      let pageCursor = page;
      let loaded = await loadFilteredPage(pageCursor);
      // A newer first-page fetch (say, the server's saved filters arriving) supersedes this one.
      if (page === 1 && firstPageRequest !== latestFirstPageRequestRef.current) return;

      let combined = loaded.filtered;
      let guard = 0;
      // An excluded person, or a distance check, can leave this page short. Pull the
      // following pages until the slot is a real profile, before the grid paints.
      while (combined.length < PAGE_SIZE && loaded.hasNext && guard < 8) {
        guard += 1;
        pageCursor += 1;
        const more = await loadFilteredPage(pageCursor);
        if (page === 1 && firstPageRequest !== latestFirstPageRequestRef.current) return;
        loaded = { ...loaded, hasNext: more.hasNext, total: more.total };
        const seen = new Set(combined.map(profile => profile.user.id));
        combined = [...combined, ...more.filtered.filter(profile => !seen.has(profile.user.id))];
      }

      // Note: Required/Pending/Their Required/Their Pending filtering is now done server-side
      // This ensures proper pagination (no ghost cards)

      if (page === 1) {
        backfillAttemptsRef.current = 0;
        backfillInFlightRef.current = false;
        setProfiles(combined);
        // Sync color-affecting filter snapshots with the filters we just fetched against.
        // This prevents card colors from flipping before the new profile data arrives.
        setAppliedRequiredOnly(applyFilters ? !!activeFilters.requiredOnly : false);
        setAppliedRequiredScope(applyFilters ? (activeFilters.requiredScope ?? 'my') : 'my');
        setAppliedTags(applyFilters ? (activeFilters.tags || []) : []);
        setAppliedDistance(applyFilters && activeFilters.distance ? activeFilters.distance : DEFAULT_RESULTS_FILTERS.distance);
        setAppliedCompatibilityType(activeFilters.compatibilityType ?? 'overall');
        setAppliedFiltersApplied(applyFilters);
      } else {
        setProfiles(prev => {
          const seen = new Set(prev.map(profile => profile.user.id));
          return [...prev, ...combined.filter(profile => !seen.has(profile.user.id))];
        });
      }

      const totalFromResponse = loaded.total;
      setTotalCount(totalFromResponse);
      setFilteredTotalCount(applyFilters ? totalFromResponse : null);
      setHasNextPage(loaded.hasNext);
      setCurrentPage(pageCursor);
      timingLog('fetchCompatibleUsers', { page, count: combined.length, total: totalFromResponse });

    } catch (error) {
      console.error('Error fetching compatible users:', error);
      if (page === 1 && firstPageRequest !== latestFirstPageRequestRef.current) return;
      // No placeholder profiles here. This used to fall back to a generated list whose ids
      // were strings like "profile-0"; the grid looked normal, the error below never showed
      // (it only renders when the list is empty), and tapping one asked the API for a user
      // that does not exist — which surfaced as "Profile not found" after a long wait.
      const status = (error as { status?: number })?.status;
      setError(
        status === 401 || status === 403
          ? 'Your session has expired. Please log in again.'
          : 'Failed to load compatible users. Please try again.'
      );
      if (page === 1) {
        setProfiles([]);
      }
    } finally {
      backfillInFlightRef.current = false;
      if (page !== 1 || firstPageRequest === latestFirstPageRequestRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    setHasHydrated(true);
    const id = localStorage.getItem('user_id') || '';
    setViewerId(id);
    if (!id) return;
    let cancelled = false;
    apiService.getAnswerExclusions(id, true)
      .then(data => {
        if (cancelled) return;
        setExclusionRows(data);
        setExclusionError('');
        setExclusionsLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setExclusionError('Could not load your exclusions.');
        setExclusionsLoaded(true);
      });
    return () => { cancelled = true; };
  }, []);

  // Snapshot current filters into pendingFilters when modal opens
  useEffect(() => {
    if (showFilterModal) {
      setApplyFiltersError('');
      setPendingFilters({
        ...filters,
        tags: normalizeExclusiveRequiredTags(filters.tags ?? [])
      });
      setExclusionDrafts({});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showFilterModal]);

  // Cycle loading text while applying filters or during initial load
  useEffect(() => {
    if (!isApplyingFilters && !loading) {
      setLoadingTextIndex(0);
      return;
    }
    const interval = setInterval(() => {
      setLoadingTextIndex(prev => (prev + 1) % 4);
    }, 1500);
    return () => clearInterval(interval);
  }, [isApplyingFilters, loading]);

  // Fetch current user's live field on mount
  useEffect(() => {
    const fetchCurrentUser = async () => {
      const currentUserId = localStorage.getItem('user_id');
      if (!currentUserId) return;

      try {
        const user = await apiService.getUser(currentUserId);
        setCurrentUserLive(user.live || null);
        if (user.profile_photo) {
          localStorage.setItem('user_profile_photo', user.profile_photo);
        }
      } catch (error) {
        console.error('Error fetching current user:', error);
      }
    };

    fetchCurrentUser();
  }, []);

  // Load celebrated matches from localStorage on mount
  useEffect(() => {
    const currentUserId = localStorage.getItem('user_id');
    if (currentUserId) {
      const celebratedMatchesKey = `celebrated_matches_${currentUserId}`;
      const celebratedMatchesStr = localStorage.getItem(celebratedMatchesKey);
      if (celebratedMatchesStr) {
        try {
          const matchesArray = JSON.parse(celebratedMatchesStr) as string[];
          const matches = new Set<string>(matchesArray);
          setCelebratedMatches(matches);
        } catch (error) {
          console.error('Error parsing celebrated matches from localStorage:', error);
        }
      }
    }
  }, []);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    timingLog('mount effect');
    posthog.capture('results_viewed');

    const hasActiveFilters = filtersApplied || !isDefaultResultsFilters(filters);

    if (!isApplyingFilters) {
      fetchCompatibleUsers(1, hasActiveFilters);
    }

    // The server copy wins: it carries filters applied on another device or browser.
    const userId = localStorage.getItem('user_id');
    if (userId) {
      apiService.getResultsFilters(userId)
        .then((serverValue) => {
          if (!serverValue || Object.keys(serverValue).length === 0) return;
          const serverFilters = normalizeResultsFilters(serverValue);
          writeStoredResultsFilters(serverFilters);
          if (sameResultsFilters(serverFilters, filters)) return;
          const active = !isDefaultResultsFilters(serverFilters);
          setFilters(serverFilters);
          setFiltersApplied(active);
          setCurrentPage(1);
          setVisibleCount(PAGE_SIZE);
          setHasNextPage(true);
          fetchCompatibleUsers(1, active, serverFilters);
        })
        .catch((loadError) => console.error('Could not load saved results filters:', loadError));
      apiService.getSavedResultFilters(userId)
        .then(setSavedFilterPresets)
        .catch((loadError) => console.error('Could not load saved filter presets:', loadError));
    }
    // Match checking is handled by the profiles.length effect after data loads
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Check for matches when page becomes visible (user navigates back to results page)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const currentUserId = localStorage.getItem('user_id');
        if (currentUserId && !showMatchCelebration) {
          // Small delay to avoid checking immediately on every visibility change
          setTimeout(() => {
            checkForMatchesOnLoad();
          }, 500);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMatchCelebration]);

  // Also check for matches when profiles are loaded (in case new matches appeared)
  useEffect(() => {
    if (profiles.length > 0 && !showMatchCelebration) {
      // Small delay to avoid checking too frequently
      const timeoutId = setTimeout(() => {
        checkForMatchesOnLoad();
      }, 1000);
      return () => clearTimeout(timeoutId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles.length, showMatchCelebration]);

  // When search term changes, refetch from page 1 with search parameters
  // Debounce to avoid refetching on every keystroke
  useEffect(() => {
    // Skip the mount run -- the initial load is already fetched elsewhere.
    // This guard used to be `if (loading) return`, which also silently dropped
    // the refetch whenever the user typed while any request was in flight (the
    // initial load or an infinite-scroll page). Because `loading` wasn't in the
    // dep array the effect never re-ran once it settled, so the search term was
    // never sent to the server and search silently degraded to filtering only
    // the pages already loaded.
    if (isInitialSearchMount.current) {
      isInitialSearchMount.current = false;
      return;
    }

    const timeoutId = setTimeout(() => {
      // Reset to page 1 and refetch with search parameters
      setCurrentPage(1);
      setProfiles([]);
      fetchCompatibleUsers(1, filtersApplied);
    }, 500); // 500ms debounce

    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, searchField]);

  // Apply filtering and sorting whenever profiles, sortOption, or searchTerm changes
  useEffect(() => {
    if (profiles.length > 0) {
      // Search is applied server-side (see the `search`/`search_field` params in
      // fetchCompatibleUsers), so `profiles` already contains only matches.
      // Re-filtering here would only ever narrow that set to the pages loaded so
      // far, hiding matches that live on pages the user hasn't scrolled to yet.
      // Distance is applied while the page is loaded, before these profiles are stored.
      // Filtering again here removed people after the page was chosen and left an empty slot.
      const nextSorted = sortProfiles(profiles, currentUserLive, appliedCompatibilityType);
      setSortedProfiles(nextSorted);
      // The grid only renders people still in this list. If a filter removed someone after
      // the page was sliced, pull the next page so that slot is a real profile.
      if (
        !loading &&
        hasNextPage &&
        nextSorted.length < visibleCount &&
        !backfillInFlightRef.current &&
        backfillAttemptsRef.current < 6
      ) {
        backfillAttemptsRef.current += 1;
        backfillInFlightRef.current = true;
        void fetchCompatibleUsers(currentPage + 1, filtersApplied);
      }
    } else {
      // If no profiles, clear sorted profiles
      setSortedProfiles([]);
    }
  }, [profiles, sortOption, searchTerm, searchField, appliedFiltersApplied, appliedCompatibilityType, appliedRequiredOnly, appliedRequiredScope, currentUserLive, loading, hasNextPage, visibleCount, currentPage, filtersApplied]); // eslint-disable-line react-hooks/exhaustive-deps

  // Click outside detection for sort dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        showSortDropdown &&
        sortDropdownRef.current &&
        sortButtonRef.current &&
        !sortDropdownRef.current.contains(event.target as Node) &&
        !sortButtonRef.current.contains(event.target as Node)
      ) {
        setShowSortDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showSortDropdown]);

  useEffect(() => {
    if (!presetMenuId) return;
    const closeOnOutside = (event: MouseEvent) => {
      if (presetMenuRef.current && !presetMenuRef.current.contains(event.target as Node)) {
        setPresetMenuId(null);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPresetMenuId(null);
    };
    document.addEventListener('mousedown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [presetMenuId]);

  useEffect(() => {
    writeStoredResultsFilters(filters);
  }, [filters]);

  useEffect(() => {
    if (!lastCompatibilityTypeRef.current) {
      lastCompatibilityTypeRef.current = filters.compatibilityType;
      return;
    }

    if (lastCompatibilityTypeRef.current === filters.compatibilityType) {
      return;
    }

    lastCompatibilityTypeRef.current = filters.compatibilityType;

    if (isApplyingFilters) {
      return;
    }

    setCurrentPage(1);
    setVisibleCount(PAGE_SIZE);
    setProfiles([]);
    setSortedProfiles([]);
    setHasNextPage(true);
    fetchCompatibleUsers(1, filtersApplied);
  }, [filters.compatibilityType, filtersApplied, isApplyingFilters]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleShowMore = async () => {
    if (visibleCount < profiles.length) {
      // Show all current profiles
      setVisibleCount(profiles.length);
    } else if (hasNextPage) {
      // Load next page
      await fetchCompatibleUsers(currentPage + 1, filtersApplied);
      // After loading, update visibleCount to show the new profiles
      setVisibleCount(prev => prev + PAGE_SIZE);
    }
  };

  // Toggle tag via API
  const toggleTagAPI = async (userId: string, tagName: string) => {
    const currentUserId = localStorage.getItem('user_id');
    if (!currentUserId) return;

    try {
      const response = await fetch(`${getApiUrl(API_ENDPOINTS.USER_RESULTS)}/toggle_tag/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: currentUserId,
          result_user_id: userId,
          tag: tagName,
        }),
      });

      if (!response.ok) {
        // Surface the new "required questions unanswered" gate cleanly
        let payload: { error?: string; message?: string } | null = null;
        try { payload = await response.json(); } catch { /* noop */ }
        if (response.status === 403 && (payload?.error === 'required_questions_unanswered' || payload?.error === 'approval_required')) {
          const err = new Error(payload.message || 'Like not allowed');
          (err as Error & { code?: string }).code = payload.error;
          throw err;
        }
        throw new Error('Failed to toggle tag');
      }

      return await response.json();
    } catch (error) {
      console.error('Error toggling tag:', error);
      throw error;
    }
  };

  // Check if the other user has approved me
  const checkIfTheyApprovedMe = async (userId: string): Promise<boolean> => {
    const currentUserId = localStorage.getItem('user_id');
    if (!currentUserId) return false;

    try {
      const theirTagsResponse = await fetch(
        `${getApiUrl(API_ENDPOINTS.USER_RESULTS)}/user_tags/?user_id=${userId}&result_user_id=${currentUserId}`,
        { headers: { 'Content-Type': 'application/json' } }
      );

      if (theirTagsResponse.ok) {
        const theirData = await theirTagsResponse.json();
        const theirNormalizedTags = (theirData.tags || []).map((tag: string) => tag.toLowerCase());
        return theirNormalizedTags.includes('approve') || theirNormalizedTags.includes('like');
      }
    } catch (error) {
      console.error('Error checking if they approved me:', error);
    }
    return false;
  };

  // Check if there's a match (both users liked each other)
  const checkForMatch = async (userId: string, currentTags: string[]) => {
    const currentUserId = localStorage.getItem('user_id');
    if (!currentUserId) return false;

    try {
      const iLikedThem = currentTags.includes('like');
      if (!iLikedThem) return false;

      // Check if they've liked me
      const theirTagsResponse = await fetch(
        `${getApiUrl(API_ENDPOINTS.USER_RESULTS)}/user_tags/?user_id=${userId}&result_user_id=${currentUserId}`,
        { headers: { 'Content-Type': 'application/json' } }
      );

      if (theirTagsResponse.ok) {
        const theirData = await theirTagsResponse.json();
        const theirNormalizedTags = (theirData.tags || []).map((tag: string) => tag.toLowerCase());
        return theirNormalizedTags.includes('like');
      }
    } catch (error) {
      console.error('Error checking for match:', error);
    }
    return false;
  };

  // Helper function to create a consistent match key from two user IDs
  const getMatchKey = (userId1: string, userId2: string): string => {
    // Sort IDs to ensure consistent key regardless of order
    const sorted = [userId1, userId2].sort();
    return `${sorted[0]}_${sorted[1]}`;
  };

  // Check for matches on page load and show celebrations for uncelebrated matches
  const checkForMatchesOnLoad = async () => {
    if (isCheckingMatchesRef.current) return;
    isCheckingMatchesRef.current = true;

    const currentUserId = localStorage.getItem('user_id');
    if (!currentUserId) {
      isCheckingMatchesRef.current = false;
      return;
    }

    timingLog('checkForMatchesOnLoad start');

    try {
      // Get all users I've liked
      const myLikesResponse = await fetch(
        `${getApiUrl(API_ENDPOINTS.USER_RESULTS)}/by_tag/?tag=like&user_id=${currentUserId}`,
        { headers: { 'Content-Type': 'application/json' } }
      );

      if (!myLikesResponse.ok) return;

      const myLikes = await myLikesResponse.json();
      
      // Get celebrated matches from localStorage (stored as match pairs)
      const celebratedMatchesKey = `celebrated_matches_${currentUserId}`;
      const celebratedMatchesStr = localStorage.getItem(celebratedMatchesKey);
      let celebratedMatches = new Set<string>();
      
      if (celebratedMatchesStr) {
        try {
          const parsed = JSON.parse(celebratedMatchesStr) as string[];
          celebratedMatches = new Set(parsed);
        } catch (error) {
          console.error('Error parsing celebrated matches from localStorage:', error);
          // If parsing fails, clear the corrupted data
          localStorage.removeItem(celebratedMatchesKey);
        }
      }
      
      // Check each user I've liked to see if they've liked me back
      for (const like of myLikes) {
        const matchedUserId = like.result_user?.id || like.result_user_id;
        if (!matchedUserId) continue;

        // Create match key for this pair
        const matchKey = getMatchKey(currentUserId, matchedUserId);
        // Skip if already celebrated
        if (celebratedMatches.has(matchKey)) {
          // Verify the match still exists - if not, remove from celebrated list
          const theirTagsResponse = await fetch(
            `${getApiUrl(API_ENDPOINTS.USER_RESULTS)}/user_tags/?user_id=${matchedUserId}&result_user_id=${currentUserId}`,
            { headers: { 'Content-Type': 'application/json' } }
          );

          if (theirTagsResponse.ok) {
            const theirData = await theirTagsResponse.json();
            const theirNormalizedTags = (theirData.tags || []).map((tag: string) => tag.toLowerCase());
            
            if (!theirNormalizedTags.includes('like')) {
              celebratedMatches.delete(matchKey);
              localStorage.setItem(celebratedMatchesKey, JSON.stringify(Array.from(celebratedMatches)));
            }
          }
          continue;
        }

        // Check if they've liked me back
        const theirTagsResponse = await fetch(
          `${getApiUrl(API_ENDPOINTS.USER_RESULTS)}/user_tags/?user_id=${matchedUserId}&result_user_id=${currentUserId}`,
          { headers: { 'Content-Type': 'application/json' } }
        );

        if (theirTagsResponse.ok) {
          const theirData = await theirTagsResponse.json();
          const theirNormalizedTags = (theirData.tags || []).map((tag: string) => tag.toLowerCase());
          
          if (theirNormalizedTags.includes('like')) {
            timingLog('new match found', { matchedUserId, matchKey });
            const matchedUser = like.result_user || { 
              id: matchedUserId,
              first_name: like.result_user?.first_name || 'Someone',
              username: like.result_user?.username || 'someone',
              profile_photo: like.result_user?.profile_photo || DEFAULT_AVATAR
            };

            setMatchCelebrationData({
              matchedUserId: matchedUserId,
              matchedUserName: matchedUser.first_name || matchedUser.username,
              matchedUserPhoto: matchedUser.profile_photo || DEFAULT_AVATAR,
            });
            setShowMatchCelebration(true);
            
            // Mark as celebrated using match key
            celebratedMatches.add(matchKey);
            localStorage.setItem(celebratedMatchesKey, JSON.stringify(Array.from(celebratedMatches)));
            
            // Only show one celebration at a time
            break;
          }
        }
      }
    } catch (error) {
      console.error('Error checking for matches on load:', error);
    } finally {
      isCheckingMatchesRef.current = false;
    }
  };

  // Handle sending like with optional note
  const handleSendLike = async () => {
    if (!pendingLikeProfileId) return;
    if (isOverLimit(noteText, MAX_LIKE_NOTE_CHARS)) return;

    const currentUserId = localStorage.getItem('user_id');
    if (!currentUserId) return;

    setShowNotePopup(false);

    const profileId = pendingLikeProfileId;
    const profile = profiles.find(p => p.id === profileId);
    if (!profile) return;

    const currentTags = profile.tags.map(t => t.toLowerCase());

    try {
      // Add like tag
      const newTags = currentTags.filter(tag => tag !== 'hide');
      newTags.push('like');

      // Update UI optimistically
      setProfiles(prev => prev.map(p =>
        p.id === profileId ? { ...p, tags: newTags, isLiked: true, status: 'liked' } : p
      ));

      // Remove hide tag if present before adding like
      if (currentTags.includes('hide')) {
        await toggleTagAPI(profileId, 'Hide');
      }

      // Add like tag to backend
      try {
        await toggleTagAPI(profileId, 'Like');
      } catch (err) {
        const code = (err as Error & { code?: string }).code;
        if (code === 'required_questions_unanswered') {
          // Revert optimistic UI
          setProfiles(prev => prev.map(p =>
            p.id === profileId ? { ...p, tags: currentTags, isLiked: false, status: 'approved' } : p
          ));
          alert("You need to answer all of this user's required questions before you can like them.");
          return;
        }
        if (code === 'approval_required') {
          // Target requires approval and hasn't approved us (e.g. setting changed mid-session)
          setProfiles(prev => prev.map(p =>
            p.id === profileId ? { ...p, tags: currentTags, isLiked: false, status: 'approved' } : p
          ));
          setPopupUserName(profile.user.first_name || profile.user.username);
          setShowApprovalPopup(true);
          return;
        }
        throw err;
      }
      posthog.capture('profile_liked', { liked_user_id: profileId, has_note: !!noteText.trim() });

      // Send note if provided
      if (noteText.trim()) {
        await fetch(`${getApiUrl(API_ENDPOINTS.USER_RESULTS)}/send_note/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sender_id: currentUserId,
            recipient_id: profileId,
            note: noteText.trim(),
          }),
        });
        posthog.capture('note_sent', { recipient_id: profileId });
      }

      // Check for match after adding like
      const nowMatched = await checkForMatch(profileId, newTags);
      setProfiles(prev => prev.map(p =>
        p.id === profileId ? { ...p, isMatched: nowMatched } : p
      ));

      if (nowMatched) {
        posthog.capture('match_created', { matched_user_id: profileId });
      }

      // Trigger celebration if it's a new match and hasn't been celebrated yet
      if (nowMatched) {
        // Check localStorage to see if already celebrated
        const celebratedMatchesKey = `celebrated_matches_${currentUserId}`;
        const existingMatches = localStorage.getItem(celebratedMatchesKey);
        const matchesSet = existingMatches ? new Set(JSON.parse(existingMatches)) : new Set();
        
        // Use match key (sorted pair) instead of just profileId
        const matchKey = getMatchKey(currentUserId, profileId);
        
        if (!matchesSet.has(matchKey)) {
          // It's a new match! Show celebration
        setMatchCelebrationData({
          matchedUserId: profileId,
          matchedUserName: profile.user.first_name || profile.user.username,
          matchedUserPhoto: profile.user.profile_photo || DEFAULT_AVATAR,
        });
        setShowMatchCelebration(true);
          
          // Update both state and localStorage using match key
        setCelebratedMatches(prev => new Set(prev).add(matchKey));
          matchesSet.add(matchKey);
          localStorage.setItem(celebratedMatchesKey, JSON.stringify(Array.from(matchesSet)));
        }
      }

      // Refresh tags from server to stay in sync
      const updatedTags = await fetchUserTags(profileId);
      setProfiles(prev => prev.map(p =>
        p.id === profileId ? { ...p, tags: updatedTags } : p
      ));
    } catch (error) {
      console.error('Error sending like:', error);
    } finally {
      setNoteText('');
      setPendingLikeProfileId(null);
    }
  };

  // Handle heart button click with seamless progression logic (matching profile page behavior)
  const handleHeartClick = async (profileId: string) => {
    const currentUserId = localStorage.getItem('user_id');
    if (!currentUserId) return;

    const profile = profiles.find(p => p.id === profileId);
    if (!profile) return;

    const currentTags = profile.tags.map(t => t.toLowerCase());
    const hasMatch = profile.isMatched;

    // Determine what to do based on current state
    let action = '';
    if (hasMatch || currentTags.includes('like')) {
      // If matched or liked, remove like tag (go back to approved state)
      action = 'remove_like';
    } else if (currentTags.includes('approve')) {
      // Gate: target requires answered required questions and we haven't answered them all
      if (profile.user.require_answers_for_likes && profile.theirMissingRequired) {
        alert("You need to answer all of this user's required questions before you can like them.");
        return;
      }
      // If they require approval, check they have approved me before allowing like
      if (profile.user.require_approval_for_likes !== false) {
        const theyApprovedMe = await checkIfTheyApprovedMe(profileId);
        if (!theyApprovedMe) {
          // Show popup that they need to approve you first
          setPopupUserName(profile.user.first_name || profile.user.username);
          setShowApprovalPopup(true);
          return;
        }
      }
      // They approved me, show note popup directly
      setPendingLikeProfileId(profileId);
      setShowNotePopup(true);
      return;
    } else {
      // If no tags, add approve
      action = 'add_approve';
    }

    // Update UI optimistically
    let newTags = [...currentTags];

    switch (action) {
      case 'remove_like':
        newTags = newTags.filter(tag => tag !== 'like');
        // Keep approve tag - user stays in approved state
        if (!newTags.includes('approve')) {
          newTags.push('approve');
        }
        setProfiles(prev => prev.map(p =>
          p.id === profileId ? { ...p, tags: newTags, isLiked: false, isMatched: false, status: 'approved' } : p
        ));
        break;
      case 'add_approve':
        // Add approve, remove hide if present
        newTags = newTags.filter(tag => tag !== 'hide');
        newTags.push('approve');
        setProfiles(prev => prev.map(p =>
          p.id === profileId ? { ...p, tags: newTags, status: 'approved' } : p
        ));
        break;
    }

    // Sync with backend
    try {
      switch (action) {
        case 'remove_like':
          await toggleTagAPI(profileId, 'Like');
          // Add approve back if not present
          if (!currentTags.includes('approve')) {
            await toggleTagAPI(profileId, 'Approve');
          }
          // Check for match after removing like
          const stillMatched = await checkForMatch(profileId, newTags);
          setProfiles(prev => prev.map(p =>
            p.id === profileId ? { ...p, isMatched: stillMatched } : p
          ));

          // Reset celebration flag when unmatching to allow re-celebration
          const matchKey = getMatchKey(currentUserId, profileId);
          if (!stillMatched && celebratedMatches.has(matchKey)) {
            setCelebratedMatches(prev => {
              const newSet = new Set(prev);
              newSet.delete(matchKey);
              // Also update localStorage
              const celebratedMatchesKey = `celebrated_matches_${currentUserId}`;
              localStorage.setItem(celebratedMatchesKey, JSON.stringify(Array.from(newSet)));
              return newSet;
            });
          }
          break;
        case 'add_approve':
          // Remove hide tag if present before adding approve
          if (currentTags.includes('hide')) {
            await toggleTagAPI(profileId, 'Hide');
          }
          await toggleTagAPI(profileId, 'Approve');
          posthog.capture('approve_sent', { approved_user_id: profileId });
          break;
      }

      // Refresh tags from server to stay in sync
      const updatedTags = await fetchUserTags(profileId);
      setProfiles(prev => prev.map(p =>
        p.id === profileId ? { ...p, tags: updatedTags } : p
      ));
    } catch (error) {
      console.error('Error updating progression:', error);
      // Optionally revert optimistic update on error
    }
  };


  // Dual range slider powered by react-slider for smooth dragging
  // Filter handling functions – operate on pendingFilters (committed on Apply)
  const handleCompatibilityTypeChange = (type: CompatibilityType) => {
    setPendingFilters(prev => ({ ...prev, compatibilityType: type }));
  };

  const changeCompatibilityRange = (kind: CompatibilityType, value: FilterRange) => {
    setPendingFilters(prev => ({
      ...prev,
      compatibilityRanges: { ...prev.compatibilityRanges, [kind]: value },
    }));
  };

  const handleSliderChange = (category: 'distance' | 'age', value: { min: number; max: number }) => {
    setPendingFilters(prev => ({ ...prev, [category]: value }));
  };

  const handleFilterTagToggle = (tag: string) => {
    setPendingFilters(prev => {
      const isActive = prev.tags.includes(tag);
      const exclusiveTags = EXCLUSIVE_REQUIRED_TAGS[tag] ?? [];
      const nextTags = isActive
        ? prev.tags.filter((t: string) => t !== tag)
        : [
            ...prev.tags.filter((t: string) => t !== tag && !exclusiveTags.includes(t)),
            tag
          ];

      return {
        ...prev,
        tags: normalizeExclusiveRequiredTags(nextTags)
      };
    });
  };

  const toggleRequiredOnly = () => {
    setPendingFilters(prev => ({
      ...prev,
      requiredOnly: !prev.requiredOnly
    }));
  };

  const handleRequiredScopeChange = (scope: 'my' | 'their') => {
    setPendingFilters(prev => ({ ...prev, requiredScope: scope }));
  };

  const pendingAsSavable = (): ResultsFilters => ({
    ...pendingFilters,
    tags: normalizeExclusiveRequiredTags(pendingFilters.tags ?? []),
  });

  const runPresetAction = async (action: (userId: string) => Promise<void>) => {
    const userId = localStorage.getItem('user_id');
    if (!userId || presetBusy) return;
    setPresetBusy(true);
    setPresetError('');
    try {
      await action(userId);
      setPresetMenuId(null);
      setPresetNameDraft(null);
    } catch (presetActionError) {
      setPresetError(presetActionError instanceof Error ? presetActionError.message : 'Could not update saved filters');
    } finally {
      setPresetBusy(false);
    }
  };

  const submitPresetName = () => {
    if (!presetNameDraft) return;
    const name = presetNameDraft.value.trim();
    if (!name) {
      setPresetError('Give this filter a name.');
      return;
    }
    if (presetNameDraft.id) {
      const id = presetNameDraft.id;
      void runPresetAction(async (userId) => {
        const updated = await apiService.updateSavedResultFilter(userId, id, { name });
        setSavedFilterPresets(prev => prev.map(preset => (preset.id === id ? updated : preset)));
      });
    } else {
      void runPresetAction(async (userId) => {
        const created = await apiService.createSavedResultFilter(userId, name, pendingAsSavable());
        setSavedFilterPresets(prev => [...prev, created]);
      });
    }
  };

  const loadPreset = (preset: SavedResultFilter) => {
    setPresetError('');
    setPresetMenuId(null);
    setPendingFilters(normalizeResultsFilters(preset.filters));
  };

  const updatePresetToCurrent = (preset: SavedResultFilter) => {
    void runPresetAction(async (userId) => {
      const updated = await apiService.updateSavedResultFilter(userId, preset.id, { filters: pendingAsSavable() });
      setSavedFilterPresets(prev => prev.map(item => (item.id === preset.id ? updated : item)));
    });
  };

  const deletePreset = (preset: SavedResultFilter) => {
    if (!window.confirm(`Delete the saved filter "${preset.name}"?`)) return;
    void runPresetAction(async (userId) => {
      await apiService.deleteSavedResultFilter(userId, preset.id);
      setSavedFilterPresets(prev => prev.filter(item => item.id !== preset.id));
    });
  };

  const clearAllFilters = () => {
    // Only reset the pending (in-modal) state – actual filters stay until Apply
    setPendingFilters({ ...defaultFilters });
  };

  const applyFiltersAndClose = async () => {
    // Prevent multiple simultaneous calls
    if (isApplyingFilters) return;

    // Commit pending filters → actual filters
    const filtersToApply: ResultsFilters = {
      ...pendingFilters,
      tags: normalizeExclusiveRequiredTags(pendingFilters.tags ?? [])
    };
    const userId = localStorage.getItem('user_id');
    const isClearing = isDefaultResultsFilters(filtersToApply);

    try {
      setIsApplyingFilters(true);
      setApplyFiltersError('');
      if (!userId) throw new Error('Log in again to apply your filters.');
      await apiService.setResultsFilters(userId, filtersToApply, exclusionDrafts);
      setFilters(filtersToApply);
      setExclusionRows(prev => prev.map(row => (
        row.answer_id in exclusionDrafts
          ? { ...row, excluded_answer_values: exclusionDrafts[row.answer_id] }
          : row
      )));
      setExclusionDrafts({});

      // NOTE: setAppliedTags is intentionally NOT called here.
      // It's updated inside fetchCompatibleUsers when new profiles arrive,
      // so card colors don't flip before the data refreshes.
      if (isClearing) {
        setFiltersApplied(false);
      } else {
        setFiltersApplied(true);
      }

      // Reset pagination but keep current profiles visible until new data arrives
      setCurrentPage(1);
      setVisibleCount(PAGE_SIZE);
      setHasNextPage(true);

      // Fetch with the committed filters (pass override since setState is async)
      // Old profiles stay visible behind the loading overlay
      await fetchCompatibleUsers(1, !isClearing, filtersToApply);

      // Close the modal only after data has loaded
      setShowFilterModal(false);

    } catch (error) {
      console.error('Error applying filters:', error);
      setApplyFiltersError(error instanceof Error ? error.message : 'Failed to apply filters. Please try again.');
    } finally {
      setLoading(false);
      setIsApplyingFilters(false);
    }
  };

  // Sort profiles based on selected sort option.
  // Reads from applied* snapshots (not live `filters`) so the visible cards don't
  // reorder until the new fetch corresponding to the new filters arrives.
  const sortProfiles = (profilesToSort: ResultProfile[], userLive: string | null = null, compatibilityType: string = 'overall') => {
    const sorted = [...profilesToSort];
    const getCompatibilityValue = (profile: ResultProfile) => {
      // If requiredOnly is enabled, use required compatibility scores
      if (appliedRequiredOnly && profile.compatibility) {
        const useTheirRequired = appliedRequiredScope === 'their';
        if (useTheirRequired) {
          return profile.compatibility.their_required_compatibility ?? profile.compatibility.required_im_compatible_with ?? 0;
        }
        const requiredScore = profile.compatibility.required_overall_compatibility;
        if (requiredScore !== undefined && requiredScore !== null) {
          switch (compatibilityType) {
            case 'compatible_with_me':
              return profile.compatibility.required_compatible_with_me ?? 0;
            case 'im_compatible_with':
              return profile.compatibility.required_im_compatible_with ?? 0;
            default:
              return requiredScore;
          }
        }
      }
      // Fallback to regular compatibility or non-required if missing required
      const scopeMissing = appliedRequiredScope === 'their' ? profile.theirMissingRequired : profile.missingRequired;
      const useNonRequired = appliedRequiredOnly && scopeMissing && profile.compatibilityNonRequired;
      const compatibility = useNonRequired ? profile.compatibilityNonRequired : profile.compatibility;
      switch (compatibilityType) {
        case 'compatible_with_me':
          return compatibility?.compatible_with_me ?? 0;
        case 'im_compatible_with':
          return compatibility?.im_compatible_with ?? 0;
        default:
          return compatibility?.overall_compatibility ?? 0;
      }
    };

    const compareMissingRequired = (a: ResultProfile, b: ResultProfile) => {
      if (!appliedRequiredOnly) return 0;
      const useTheirRequired = appliedRequiredScope === 'their';
      const aMissing = useTheirRequired ? Boolean(a.theirMissingRequired) : Boolean(a.missingRequired);
      const bMissing = useTheirRequired ? Boolean(b.theirMissingRequired) : Boolean(b.missingRequired);
      if (aMissing === bMissing) return 0;
      return aMissing ? 1 : -1;
    };

    sorted.sort((a, b) => {
      const missingCompare = compareMissingRequired(a, b);
      if (missingCompare !== 0) return missingCompare;

      switch (sortOption) {
        case 'compatibility':
          return getCompatibilityValue(b) - getCompatibilityValue(a);
        case 'distance':
          if (userLive) {
            const distanceA = getDistance(userLive, a.user.live);
            const distanceB = getDistance(userLive, b.user.live);

            // Handle null distances (cities not in CSV) - put them at the end
            if (distanceA === null && distanceB === null) return 0;
            if (distanceA === null) return 1;
            if (distanceB === null) return -1;

            return distanceA - distanceB;
          }
          // If user's live field is not available, sort randomly as fallback
          return Math.random() - 0.5;
        case 'age-asc':
          // Sort by age (youngest to oldest)
          return (a.user.age || 25) - (b.user.age || 25);
        case 'age-desc':
          // Sort by age (oldest to youngest)
          return (b.user.age || 25) - (a.user.age || 25);
        case 'recent':
          // Sort by recent activity - using profile ID as proxy for now
          // In production, would use last_seen or online_status
          return Math.random() - 0.5;
        default:
          return 0;
      }
    });

    return sorted;
  };

  const handleSortOptionSelect = (option: typeof sortOption) => {
    setSortOption(option);
    setShowSortDropdown(false);
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="relative flex items-center gap-2 border-b border-gray-200 p-3 sm:gap-4 sm:p-4">
        <div className="hidden shrink-0 xl:block">
          <NavLogo />
        </div>

        {/* Centered Search Bar */}
        <div className="flex min-w-0 flex-1 items-center justify-center">
          <div className="flex min-w-0 flex-1 items-center xl:flex-none xl:max-w-2xl">
            <div className="relative flex min-w-0 flex-1 items-center xl:flex-none">
              <div className="absolute inset-y-0 left-0 pl-2 sm:pl-3 flex items-center pointer-events-none">
                <svg className="h-4 w-4 sm:h-5 sm:w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder={searchField === 'name' ? 'Search by Name' : searchField === 'username' ? 'Search by Username' : searchField === 'live' ? 'Search by Location' : 'Search by About Me'}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full min-w-0 xl:w-[400px] pl-8 sm:pl-10 pr-3 py-2 sm:py-3 text-sm sm:text-base border border-gray-300 rounded-l-full rounded-r-none leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 shadow-sm"
              />
              {/* Search field picker */}
              <div className="relative shrink-0 self-stretch" ref={searchFieldDropdownRef}>
                <button
                  onClick={() => setShowSearchFieldDropdown(!showSearchFieldDropdown)}
                  aria-expanded={showSearchFieldDropdown}
                  aria-label={`Search field: ${searchField === 'name' ? 'Name' : searchField === 'username' ? 'Username' : searchField === 'live' ? 'Live' : 'About Me'}. Change it.`}
                  className="h-full px-2 sm:px-4 border border-l-0 border-gray-300 rounded-r-full text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none flex items-center gap-0.5 sm:gap-1 relative shadow-sm whitespace-nowrap"
                >
                  <span className="hidden sm:inline text-xs sm:text-sm">
                    {searchField === 'name' ? 'Name' : searchField === 'username' ? 'Username' : searchField === 'live' ? 'Live' : 'About Me'}
                  </span>
                  <svg className="w-3 h-3 sm:w-4 sm:h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Search Field Dropdown */}
                {showSearchFieldDropdown && (
                  <div
                    className="absolute top-full mt-2 right-0 w-48 bg-white rounded-2xl shadow-lg border border-gray-200 py-2 z-50"
                  >
                    <button
                      onClick={() => {
                        setSearchField('name');
                        setShowSearchFieldDropdown(false);
                      }}
                      className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors cursor-pointer ${
                        searchField === 'name' ? 'bg-gray-50' : ''
                      }`}
                    >
                      <div className={`font-semibold ${searchField === 'name' ? 'text-indigo-600' : 'text-black'}`}>Name</div>
                      <div className="text-sm text-gray-500">Search by first name</div>
                    </button>

                    <button
                      onClick={() => {
                        setSearchField('username');
                        setShowSearchFieldDropdown(false);
                      }}
                      className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors cursor-pointer ${
                        searchField === 'username' ? 'bg-gray-50' : ''
                      }`}
                    >
                      <div className={`font-semibold ${searchField === 'username' ? 'text-indigo-600' : 'text-black'}`}>Username</div>
                      <div className="text-sm text-gray-500">Search by username</div>
                    </button>

                    <button
                      onClick={() => {
                        setSearchField('live');
                        setShowSearchFieldDropdown(false);
                      }}
                      className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors cursor-pointer ${
                        searchField === 'live' ? 'bg-gray-50' : ''
                      }`}
                    >
                      <div className={`font-semibold ${searchField === 'live' ? 'text-indigo-600' : 'text-black'}`}>Live</div>
                      <div className="text-sm text-gray-500">Search by location</div>
                    </button>

                    <button
                      onClick={() => {
                        setSearchField('bio');
                        setShowSearchFieldDropdown(false);
                      }}
                      className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors cursor-pointer ${
                        searchField === 'bio' ? 'bg-gray-50' : ''
                      }`}
                    >
                      <div className={`font-semibold ${searchField === 'bio' ? 'text-indigo-600' : 'text-black'}`}>About Me</div>
                      <div className="text-sm text-gray-500">Search by About Me text</div>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={() => setShowFilterModal(true)}
              aria-label="Filter"
              className={`ml-1.5 shrink-0 xl:ml-4 inline-flex items-center justify-center h-[38px] w-[38px] xl:w-auto xl:h-auto xl:px-4 xl:py-3 border rounded-full text-sm font-medium hover:bg-gray-50 focus:outline-none cursor-pointer relative overflow-hidden ${
                showFiltersApplied ? 'border-black text-black' : 'border-gray-300 text-gray-700 bg-white'
              }`}
            >
              {showFiltersApplied && (
                <div className="absolute inset-0 bg-black opacity-[0.05]"></div>
              )}
              <span className="relative z-10 flex items-center">
                <svg className="w-4 h-4 text-black xl:mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.707A1 1 0 013 7V4z" />
                </svg>
                <span className="hidden xl:inline">Filter</span>
              </span>
            </button>

            <div className="relative ml-1.5 shrink-0 sm:ml-2">
              <button
                ref={sortButtonRef}
                onClick={() => setShowSortDropdown(!showSortDropdown)}
                aria-label="Sort"
                aria-expanded={showSortDropdown}
                className="inline-flex items-center justify-center h-[38px] w-[38px] xl:w-auto xl:h-auto xl:px-4 xl:py-3 border border-gray-300 rounded-full text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none"
              >
                <svg className="w-4 h-4 inline text-black xl:mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                </svg>
                <span className="hidden xl:inline">Sort</span>
              </button>

              {/* Sort Dropdown */}
              {showSortDropdown && (
                <div
                  ref={sortDropdownRef}
                  className="absolute top-full mt-2 right-0 w-64 bg-white rounded-2xl shadow-lg border border-gray-200 py-2 z-50"
                >
                  <button
                    onClick={() => handleSortOptionSelect('compatibility')}
                    className="w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <div className="font-semibold text-black">Compatibility</div>
                    <div className="text-sm text-gray-500">Most compatible</div>
                  </button>

                  <button
                    onClick={() => handleSortOptionSelect('distance')}
                    className="w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <div className="font-semibold text-black">Distance</div>
                    <div className="text-sm text-gray-500">Closest to you</div>
                  </button>

                  <button
                    onClick={() => handleSortOptionSelect('age-asc')}
                    className="w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <div className="font-semibold text-black">Age</div>
                    <div className="text-sm text-gray-500">From youngest to oldest</div>
                  </button>

                  <button
                    onClick={() => handleSortOptionSelect('age-desc')}
                    className="w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <div className="font-semibold text-black">Age</div>
                    <div className="text-sm text-gray-500">From oldest to youngest</div>
                  </button>

                  <button
                    onClick={() => handleSortOptionSelect('recent')}
                    className="w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <div className="font-semibold text-black">Recent</div>
                    <div className="text-sm text-gray-500">Recently online</div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0">
          <HamburgerMenu desktopBells />
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-6 max-w-7xl">
        {/* Title and Count */}
        <div className="mb-8 flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold text-gray-900">Results</h1>
              {ringKeyVariants.length > 0 && <RingKeyTip variants={ringKeyVariants} />}
            </div>
            <p className="text-base text-gray-500">
              Showing {Math.min(sortedProfiles.length, visibleCount)} of {searchTerm.trim() && !loading ? totalCount : (showFiltersApplied && filteredTotalCount !== null ? filteredTotalCount : (totalCount > 0 ? totalCount : 'many'))} people
              {searchTerm.trim() && ` (matching "${searchTerm}")`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => router.push('/questions?filter=answered')}
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-800 shadow-sm hover:border-[#672DB7] hover:text-[#672DB7] cursor-pointer"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            My Answers
          </button>
        </div>

        {/* Active Filter Chips */}
        {hasHydrated && (
          <div className="flex items-center gap-2 flex-wrap mb-4">
            {/* Compatibility Type chip (always visible, including default 'Overall') */}
            {(() => {
              const label =
                filters.compatibilityType === 'compatible_with_me'
                  ? COMPATIBILITY_TYPE_LABELS.compatible_with_me
                  : filters.compatibilityType === 'im_compatible_with'
                    ? COMPATIBILITY_TYPE_LABELS.im_compatible_with
                    : 'Overall Compatibility';
              const iconPath =
                filters.compatibilityType === 'compatible_with_me'
                  ? 'M17 8l4 4m0 0l-4 4m4-4H3' // arrow-right
                  : filters.compatibilityType === 'im_compatible_with'
                    ? 'M7 16l-4-4m0 0l4-4m-4 4h18' // arrow-left
                    : 'M13 10V3L4 14h7v7l9-11h-7z'; // bolt/spark
              return (
                <button
                  type="button"
                  onClick={() => setShowFilterModal(true)}
                  className="group relative inline-flex items-center gap-1.5 sm:gap-2 pl-1 pr-2.5 py-1 sm:pl-1.5 sm:pr-4 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-semibold bg-white shadow-sm hover:shadow-md transition-all duration-200 ring-1 ring-purple-200/70 hover:ring-purple-400 cursor-pointer"
                >
                  <span className="flex shrink-0 items-center justify-center w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
                    <svg className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d={iconPath} />
                    </svg>
                  </span>
                  <span className="bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">
                    {label}
                  </span>
                </button>
              );
            })()}

            {/* Required chip */}
            {showFiltersApplied && filters.requiredOnly && (
              <button
                type="button"
                onClick={() => setShowFilterModal(true)}
                className="group relative inline-flex items-center gap-1.5 sm:gap-2 pl-1 pr-2.5 py-1 sm:pl-1.5 sm:pr-4 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-semibold bg-white shadow-sm hover:shadow-md transition-all duration-200 ring-1 ring-purple-200/70 hover:ring-purple-400 cursor-pointer"
              >
                <span className="flex shrink-0 items-center justify-center w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
                  <svg className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </span>
                <span className="bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">
                  {(filters.requiredScope ?? 'my') === 'their' ? 'Their Required' : 'My Required'}
                </span>
              </button>
            )}

            {/* Compatibility range chip (only when non-default) */}
            {showFiltersApplied && COMPATIBILITY_TYPES.map(kind => {
              const range = filters.compatibilityRanges[kind];
              if (isFullCompatibilityRange(range)) return null;
              return (
              <button
                key={kind}
                type="button"
                onClick={() => setShowFilterModal(true)}
                className="group relative inline-flex items-center gap-1.5 sm:gap-2 pl-1 pr-2.5 py-1 sm:pl-1.5 sm:pr-4 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-semibold bg-white shadow-sm hover:shadow-md transition-all duration-200 ring-1 ring-purple-200/70 hover:ring-purple-400 cursor-pointer"
              >
                <span className="flex shrink-0 items-center justify-center w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
                  <svg className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19l9-9M7.5 7.5h.01M16.5 16.5h.01M6.6 4h10.8a2.6 2.6 0 012.6 2.6v10.8a2.6 2.6 0 01-2.6 2.6H6.6A2.6 2.6 0 014 17.4V6.6A2.6 2.6 0 016.6 4z" />
                  </svg>
                </span>
                <span className="bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">
                  {COMPATIBILITY_TYPE_LABELS[kind]} {range.min === range.max ? `${range.min}%` : `${range.min}% – ${range.max}%`}
                </span>
              </button>
              );
            })}

            {/* Distance range chip (only when non-default) */}
            {showFiltersApplied && (filters.distance.min > 1 || filters.distance.max < 100) && (
              <button
                type="button"
                onClick={() => setShowFilterModal(true)}
                className="group relative inline-flex items-center gap-1.5 sm:gap-2 pl-1 pr-2.5 py-1 sm:pl-1.5 sm:pr-4 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-semibold bg-white shadow-sm hover:shadow-md transition-all duration-200 ring-1 ring-purple-200/70 hover:ring-purple-400 cursor-pointer"
              >
                <span className="flex shrink-0 items-center justify-center w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
                  <svg className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </span>
                <span className="bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">
                  Distance {filters.distance.min === filters.distance.max ? `${filters.distance.min} mi` : `${filters.distance.min} – ${filters.distance.max} mi`}
                </span>
              </button>
            )}

            {/* Age range chip (only when non-default) */}
            {showFiltersApplied && (filters.age.min > 18 || filters.age.max < 80) && (
              <button
                type="button"
                onClick={() => setShowFilterModal(true)}
                className="group relative inline-flex items-center gap-1.5 sm:gap-2 pl-1 pr-2.5 py-1 sm:pl-1.5 sm:pr-4 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-semibold bg-white shadow-sm hover:shadow-md transition-all duration-200 ring-1 ring-purple-200/70 hover:ring-purple-400 cursor-pointer"
              >
                <span className="flex shrink-0 items-center justify-center w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
                  <svg className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </span>
                <span className="bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">
                  Age {filters.age.min === filters.age.max ? filters.age.min : `${filters.age.min} – ${filters.age.max}`}
                </span>
              </button>
            )}

            {/* Tag chips */}
            {showFiltersApplied && filters.tags.map((tag: string) => (
              <button
                key={tag}
                type="button"
                onClick={() => setShowFilterModal(true)}
                className="group relative inline-flex items-center gap-1.5 sm:gap-2 pl-1 pr-2.5 py-1 sm:pl-1.5 sm:pr-4 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-semibold bg-white shadow-sm hover:shadow-md transition-all duration-200 ring-1 ring-purple-200/70 hover:ring-purple-400 cursor-pointer"
              >
                <span className="flex shrink-0 items-center justify-center w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
                  <svg className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5a1.99 1.99 0 011.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.99 1.99 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                </span>
                <span className="bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">
                  {getFilterTagLabel(tag)}
                </span>
              </button>
            ))}
          </div>
        )}

        {loading && profiles.length === 0 ? (
          <div className="flex justify-center items-center py-20">
            <div className="flex flex-col items-center">
              {/* Heart with math operators */}
              <div className="relative w-40 h-40 flex items-center justify-center">
                {['×', '÷', '+', '−', '=', '%', '√'].map((op, i) => (
                  <span
                    key={op}
                    className="results-math-operator absolute text-xl font-bold"
                    style={{
                      color: '#672DB7',
                      opacity: 0.6,
                      animationDelay: `${i * 0.3}s`,
                      top: '50%',
                      left: '50%',
                    }}
                  >
                    {op}
                  </span>
                ))}
                <svg
                  className="results-heart-pulse relative z-10"
                  width="72"
                  height="72"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <defs>
                    <linearGradient id="resultsHeartGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#A855F7" />
                      <stop offset="50%" stopColor="#7C3AED" />
                      <stop offset="100%" stopColor="#672DB7" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                    fill="url(#resultsHeartGradient)"
                  />
                </svg>
              </div>
              <p className="mt-6 text-lg font-semibold text-gray-700 results-loading-text">
                {['Finding people...', 'Crunching the numbers...', 'Calculating compatibility...', 'Almost there...'][loadingTextIndex]}
              </p>
            </div>
          </div>
        ) : error && profiles.length === 0 ? (
          <div className="flex justify-center items-center py-12">
            <div className="text-red-500">{error}</div>
          </div>
        ) : sortedProfiles.length === 0 && searchTerm.trim() && !loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="text-gray-500">No users found matching &quot;{searchTerm}&quot;</div>
          </div>
        ) : sortedProfiles.length === 0 && searchTerm.trim() && loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="text-gray-500">Searching...</div>
          </div>
        ) : (
          <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {sortedProfiles.slice(0, visibleCount).map((profile, index) => {
              // Get the appropriate compatibility score based on selected type
              const getCompatibilityScore = (compatibility: CompatibilityResult | undefined) => {
                switch (filters.compatibilityType) {
                  case 'compatible_with_me':
                    return compatibility?.compatible_with_me ?? 0;
                  case 'im_compatible_with':
                    return compatibility?.im_compatible_with ?? 0;
                  default:
                    return compatibility?.overall_compatibility ?? 0;
                }
              };

              // Determine if this profile should show pending color
              // Use appliedTags (what was actually applied) not filters.tags (current UI state)
              // Show pending color if:
              // 1. Pending tag is applied (they haven't answered my required)
              // 2. Their Pending tag is applied (I haven't answered their required)
              // 3. OR requiredOnly is on AND this profile is missing required AND Required tag is NOT applied
              const hasPendingTagApplied = appliedTags.includes('Pending');
              const hasRequiredTagApplied = appliedTags.includes('Required');
              const hasTheirPendingTagApplied = appliedTags.includes('Their Pending');
              const hasTheirRequiredTagApplied = appliedTags.includes('Their Required');
              const cardVariant = getCardVariant(profile, {
                appliedTags,
                appliedRequiredOnly,
                appliedRequiredScope,
              });

              // When requiredOnly is enabled, show required compatibility if available
              // Use appliedTags / appliedRequired* snapshots so the displayed colors and scores
              // stay in sync with the currently-loaded profile data (don't flip on filter toggle).
              let compatibilitySource = profile.compatibility;
              if (appliedRequiredOnly || hasRequiredTagApplied || hasPendingTagApplied || hasTheirRequiredTagApplied || hasTheirPendingTagApplied) {
                const useTheirRequired = appliedRequiredScope === 'their';
                const theirScoreVal = profile.compatibility?.their_required_compatibility ?? profile.compatibility?.required_im_compatible_with;
                if (useTheirRequired && theirScoreVal !== undefined && theirScoreVal !== null) {
                  const theirScore = theirScoreVal ?? 0;
                  compatibilitySource = {
                    ...profile.compatibility,
                    overall_compatibility: theirScore,
                    compatible_with_me: theirScore,
                    im_compatible_with: theirScore,
                  };
                } else if (profile.compatibility?.required_overall_compatibility !== undefined &&
                    profile.compatibility?.required_overall_compatibility !== null) {
                  compatibilitySource = {
                    ...profile.compatibility,
                    overall_compatibility: profile.compatibility.required_overall_compatibility || 0,
                    compatible_with_me: profile.compatibility.required_compatible_with_me ?? 0,
                    im_compatible_with: profile.compatibility.required_im_compatible_with ?? 0,
                  };
                }
              }
              const compatibilityScore = getCompatibilityScore(compatibilitySource);
              const firstName = profile.user.first_name || profile.user.username;
              const age = profile.user.age || 25;
              const profilePhoto = profile.user.profile_photo || DEFAULT_AVATAR;
              const normalizedProfileTags = profile.tags.map(t => t.toLowerCase());
              const alreadyLikedOrMatched = profile.isMatched || normalizedProfileTags.includes('like');
              const isApprovedState = !alreadyLikedOrMatched && normalizedProfileTags.includes('approve');
              const statusKind: ResultStatusKind = profile.isMatched
                ? 'matched'
                : normalizedProfileTags.includes('like')
                  ? 'liked'
                  : normalizedProfileTags.includes('approve')
                    ? 'approved'
                    : 'approve';
              const statusLabel =
                statusKind === 'matched'
                  ? 'Matched'
                  : statusKind === 'liked'
                    ? 'Liked'
                    : statusKind === 'approved'
                      ? 'Approved'
                      : 'Approve';
              // Gate: target user requires answered required questions, and we haven't answered them all
              const likeGated = !!profile.user.require_answers_for_likes && !!profile.theirMissingRequired;
              const heartDisabled = likeGated && isApprovedState; // only block when next click would create a like

              return (
                <div key={`${profile.user.id}-${index}`} className="relative">
                  <CardWithProgressBorder percentage={compatibilityScore} variant={cardVariant}>
                    <div
                      onClick={() => {
                        const fromSearch = Boolean(searchTerm.trim() && profile.profileSearchGrant);
                        if (fromSearch && profile.profileSearchGrant) {
                          rememberProfileSearchGrant(profile.user.id, profile.profileSearchGrant);
                        }
                        router.push(`/profile/${profile.user.id}?border=${cardVariant}${fromSearch ? '&from=search' : ''}`);
                      }}
                      className="relative rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                    >
                      {/* Status Indicator */}
                      <div className="absolute top-0 left-0 z-20">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (heartDisabled) return;
                            handleHeartClick(profile.id);
                          }}
                          disabled={heartDisabled}
                          title={heartDisabled ? "Answer their required questions to like" : undefined}
                          aria-label={heartDisabled ? "Answer their required questions to like" : statusLabel}
                          className={`flex h-8 min-w-8 items-center justify-center rounded-br-xl bg-white/25 px-2 py-1 text-white backdrop-blur-md sm:h-10 sm:min-w-10 sm:px-2.5 sm:py-1.5 shadow-[inset_-1px_-1px_0_0_rgba(255,255,255,0.28)] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                            heartDisabled
                              ? 'cursor-not-allowed opacity-55'
                              : 'cursor-pointer hover:bg-white/35 active:scale-95'
                          }`}
                        >
                          <ResultStatusGlyph status={statusKind} />
                        </button>
                      </div>

                      {/* Incoming interest, top-right. Only worth showing before it is
                          reciprocated — once matched, the status glyph already says so. */}
                      {!profile.isMatched && (profile.likedMe || profile.approvedMe) && (
                        <div
                          className="absolute top-0 right-0 z-20 flex h-6 items-center rounded-bl-xl bg-white/25 px-1.5 text-white backdrop-blur-md shadow-[inset_1px_-1px_0_0_rgba(255,255,255,0.28)] sm:h-7 sm:px-2"
                          title={profile.likedMe ? 'They liked you' : 'They approved you'}
                        >
                          <span className="text-[9px] font-bold uppercase tracking-wide [text-shadow:_0_1px_2px_rgba(0,0,0,0.6)] sm:text-[10px]">
                            {profile.likedMe ? 'Liked you' : 'Approved you'}
                          </span>
                        </div>
                      )}

                      {/* Profile Image */}
                      <div className="relative aspect-square bg-gray-200">
                        <Image
                          src={profilePhoto}
                          alt={firstName}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="object-cover"
                        />

                        {/* Gradient Overlay */}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

                        {/* Name and score share one flex row so the badge reserves its own
                            width and the name truncates instead of running underneath it.
                            At two cards per row the photo is only ~148px wide on a phone. */}
                        <div className="absolute bottom-0 left-0 right-0 z-20 flex items-end justify-between gap-1 text-white">
                          <h3 className="min-w-0 flex-1 truncate px-2 pt-3 pb-1.5 font-bold text-xs leading-none sm:px-3 sm:text-xl [text-shadow:_0_1px_2px_rgba(0,0,0,0.6)]">
                            {firstName}, {age}
                          </h3>

                          {/* Compatibility Percentage Corner Badge */}
                          <div
                            className={`shrink-0 flex items-center justify-center rounded-tl-2xl px-1.5 py-1.5 text-[10px] font-bold backdrop-blur-md pointer-events-none sm:px-3 sm:text-base
                              [text-shadow:_0_1px_2px_rgba(0,0,0,0.6)]
                              ${profile.user.is_online
                                ? 'bg-green-500/40 shadow-[inset_0_2px_0_0_rgba(34,197,94,0.9),inset_2px_0_0_0_rgba(34,197,94,0.9)]'
                                : 'bg-white/25'
                              }`}
                          >
                            {Math.round(compatibilityScore)}%
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardWithProgressBorder>
                </div>
              );
            })}
          </div>
          </>
        )}

        {/* Show More Button - hide when searching or during initial load */}
        {!searchTerm.trim() && profiles.length > 0 && (visibleCount < profiles.length || hasNextPage) && (
          <div className="flex justify-center mt-8">
            <button
              onClick={handleShowMore}
              disabled={loading}
              className="px-8 py-3 bg-[#ECECEC] text-black rounded-full hover:bg-gray-300 transition-colors duration-200 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Loading...' : 'Show More'}
            </button>
          </div>
        )}
        
        {/* Show loader when searching and loading more pages */}
        {searchTerm.trim() && loading && sortedProfiles.length > 0 && (
          <div className="flex justify-center mt-8">
            <div className="text-gray-500">Loading more results...</div>
          </div>
        )}
      </div>

      {/* Filter Modal */}
      {showFilterModal && (
        <div
          className="fixed inset-0 flex items-center justify-center z-[200]"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)' }}
          onClick={() => { if (!isApplyingFilters) setShowFilterModal(false); }}
        >
          <div
            className="bg-white rounded-3xl shadow-lg w-full max-w-xl mx-4 h-[80vh] flex flex-col relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Loading Animation Overlay */}
            {isApplyingFilters && (
              <div className="absolute inset-0 bg-white z-50 flex flex-col items-center justify-center rounded-3xl filter-loading-overlay">
                {/* Heart with math operators */}
                <div className="relative w-40 h-40 flex items-center justify-center">
                  {/* Floating math operators */}
                  {['×', '÷', '+', '−', '=', '%', '√'].map((op, i) => (
                    <span
                      key={op}
                      className="filter-math-operator absolute text-xl font-bold"
                      style={{
                        color: '#672DB7',
                        opacity: 0.6,
                        animationDelay: `${i * 0.3}s`,
                        top: '50%',
                        left: '50%',
                      }}
                    >
                      {op}
                    </span>
                  ))}
                  {/* Pulsing gradient heart */}
                  <svg
                    className="filter-heart-pulse relative z-10"
                    width="72"
                    height="72"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <defs>
                      <linearGradient id="heartGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#A855F7" />
                        <stop offset="50%" stopColor="#7C3AED" />
                        <stop offset="100%" stopColor="#672DB7" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                      fill="url(#heartGradient)"
                    />
                  </svg>
                </div>

                {/* Cycling loading text */}
                <p className="mt-6 text-lg font-semibold text-gray-700 filter-loading-text">
                  {['Crunching the numbers...', 'Running the math...', 'Calculating compatibility...', 'Finding people...'][loadingTextIndex]}
                </p>
              </div>
            )}

            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-lg font-semibold">Filters</h2>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => { if (!isApplyingFilters) setShowFilterModal(false); }}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {applyFiltersError && <p role="alert" className="shrink-0 px-4 py-2 text-sm text-red-700 sm:px-8">{applyFiltersError}</p>}

            {/* Content */}
            <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8">
              <div className="w-full max-w-2xl">
                <section aria-labelledby="compatibility-filters-title" className="mb-6 rounded-2xl ring-1 ring-purple-200/70 bg-gradient-to-br from-purple-50/60 to-white p-4 sm:p-5 shadow-sm">
                  <div className="mb-3 flex items-center gap-2.5">
                    <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </span>
                    <h3 id="compatibility-filters-title" className="text-base font-semibold bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">Compatibility</h3>
                    <InfoTip label="About compatibility types">
                      <div className="space-y-2">
                        <div>
                          <span className="font-semibold">Overall (default):</span> The combined score of both compatibilities
                        </div>
                        <div>
                          <span className="font-semibold">My Preferences:</span> How well they match what you&apos;re looking for
                        </div>
                        <div>
                          <span className="font-semibold">Their Preferences:</span> How well you match what they&apos;re looking for
                        </div>
                      </div>
                    </InfoTip>
                  </div>
                  <p id="compatibility-display-label" className="mb-2 text-xs font-medium text-gray-600">Score shown on Results cards</p>
                  <div role="group" aria-labelledby="compatibility-display-label" className="grid grid-cols-[0.7fr_1fr_1.15fr] items-stretch bg-white rounded-lg p-1.5 ring-1 ring-purple-200 w-full">
                    <button
                      type="button"
                      onClick={() => handleCompatibilityTypeChange('overall')}
                      className={`min-w-0 min-h-[44px] px-1 sm:px-3 py-2.5 rounded-lg text-[10px] sm:text-sm font-semibold leading-tight whitespace-nowrap transition-all cursor-pointer ${
                        pendingFilters.compatibilityType === 'overall'
                        ? 'bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-sm'
                        : 'text-purple-900 hover:bg-purple-50'
                      }`}
                    >
                      {COMPATIBILITY_TYPE_LABELS.overall}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCompatibilityTypeChange('compatible_with_me')}
                      className={`min-w-0 min-h-[44px] px-1 sm:px-3 py-2.5 rounded-lg text-[10px] sm:text-sm font-semibold leading-tight whitespace-nowrap transition-all cursor-pointer ${
                        pendingFilters.compatibilityType === 'compatible_with_me'
                          ? 'bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-sm'
                          : 'text-purple-900 hover:bg-purple-50'
                        }`}
                    >
                      {COMPATIBILITY_TYPE_LABELS.compatible_with_me}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCompatibilityTypeChange('im_compatible_with')}
                      className={`min-w-0 min-h-[44px] px-1 sm:px-3 py-2.5 rounded-lg text-[10px] sm:text-sm font-semibold leading-tight whitespace-nowrap transition-all cursor-pointer ${
                        pendingFilters.compatibilityType === 'im_compatible_with'
                          ? 'bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-sm'
                          : 'text-purple-900 hover:bg-purple-50'
                        }`}
                    >
                      {COMPATIBILITY_TYPE_LABELS.im_compatible_with}
                    </button>
                  </div>
                  <div className="mt-4 divide-y divide-purple-100 border-t border-purple-100">
                    {COMPATIBILITY_TYPES.map(kind => (
                      <DualRangeSlider
                        key={kind}
                        inCard
                        min={FULL_COMPATIBILITY_RANGE.min}
                        max={FULL_COMPATIBILITY_RANGE.max}
                        value={pendingFilters.compatibilityRanges[kind]}
                        onChange={(value) => changeCompatibilityRange(kind, value)}
                        onClear={() => changeCompatibilityRange(kind, FULL_COMPATIBILITY_RANGE)}
                        label={COMPATIBILITY_TYPE_LABELS[kind]}
                        unit="%"
                      />
                    ))}
                  </div>
                </section>

              <DualRangeSlider
                min={DEFAULT_RESULTS_FILTERS.distance.min}
                max={DEFAULT_RESULTS_FILTERS.distance.max}
                value={pendingFilters.distance}
                onChange={(value) => handleSliderChange('distance', value)}
                onClear={() => handleSliderChange('distance', DEFAULT_RESULTS_FILTERS.distance)}
                label="Distance"
                unit="mi"
                icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 21s7-5.4 7-11a7 7 0 10-14 0c0 5.6 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>}
              />

              <DualRangeSlider
                min={DEFAULT_RESULTS_FILTERS.age.min}
                max={DEFAULT_RESULTS_FILTERS.age.max}
                value={pendingFilters.age}
                onChange={(value) => handleSliderChange('age', value)}
                onClear={() => handleSliderChange('age', DEFAULT_RESULTS_FILTERS.age)}
                label="Age"
                icon={<svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 3v2m8-2v2M4 9h16M6 5h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2z" /></svg>}
              />

                {viewerId && (
                  <ExcludedQuestionsSection
                    rows={exclusionRows}
                    loaded={exclusionsLoaded}
                    error={exclusionError}
                    drafts={exclusionDrafts}
                    onClear={() => setExclusionDrafts(Object.fromEntries(
                      exclusionRows.filter(row => row.excluded_answer_values.length).map(row => [row.answer_id, []])
                    ))}
                    onDraftChange={(answerId, values) => setExclusionDrafts(prev => ({ ...prev, [answerId]: values }))}
                  />
                )}
                {/* Saved Filter States */}
                <div className="mb-6 rounded-2xl ring-1 ring-purple-200/70 bg-gradient-to-br from-purple-50/60 to-white p-4 sm:p-5 shadow-sm">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                        </svg>
                      </span>
                      <h3 className="text-base font-semibold bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">Saved Filter States</h3>
                    </div>
                    {!presetNameDraft && (
                      <button
                        type="button"
                        onClick={() => {
                          setPresetError('');
                          setPresetMenuId(null);
                          setPresetNameDraft({ value: '' });
                        }}
                        disabled={presetBusy || savedFilterPresets.length >= MAX_SAVED_RESULT_FILTERS}
                        className="text-sm font-semibold text-[#672DB7] hover:text-purple-900 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        + Save current
                      </button>
                    )}
                  </div>

                  {presetNameDraft && (
                    <form
                      className="mb-3 flex items-center gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        submitPresetName();
                      }}
                    >
                      <input
                        autoFocus
                        type="text"
                        value={presetNameDraft.value}
                        maxLength={MAX_SAVED_RESULT_FILTER_NAME}
                        onChange={(event) => setPresetNameDraft({ ...presetNameDraft, value: event.target.value })}
                        placeholder={presetNameDraft.id ? 'New name' : 'Name this filter'}
                        className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#672DB7] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={presetBusy}
                        className="rounded-lg bg-[#672DB7] px-3 py-2 text-sm font-semibold text-white hover:bg-purple-900 disabled:opacity-50 cursor-pointer"
                      >
                        {presetNameDraft.id ? 'Rename' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPresetNameDraft(null);
                          setPresetError('');
                        }}
                        className="rounded-lg px-2 py-2 text-sm font-medium text-gray-500 hover:text-gray-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </form>
                  )}

                  {savedFilterPresets.length === 0 ? (
                    <p className="text-xs text-gray-500">
                      Save the filters above to switch back to them in one tap.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {savedFilterPresets.map((preset) => (
                        <div key={preset.id} className="relative" ref={presetMenuId === preset.id ? presetMenuRef : undefined}>
                          <div className="inline-flex items-center rounded-full bg-white ring-1 ring-purple-200 hover:ring-purple-400">
                            <button
                              type="button"
                              onClick={() => loadPreset(preset)}
                              className="max-w-[12rem] truncate py-1.5 pl-3 pr-1.5 text-sm font-semibold text-purple-900 cursor-pointer"
                              title={`Load "${preset.name}"`}
                            >
                              {preset.name}
                            </button>
                            <button
                              type="button"
                              onClick={() => setPresetMenuId(presetMenuId === preset.id ? null : preset.id)}
                              className="flex h-7 w-7 items-center justify-center rounded-full text-purple-900/60 hover:text-purple-900 cursor-pointer"
                              aria-label={`Options for ${preset.name}`}
                              aria-expanded={presetMenuId === preset.id}
                            >
                              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M10 6a2 2 0 110-4 2 2 0 010 4zm0 6a2 2 0 110-4 2 2 0 010 4zm0 6a2 2 0 110-4 2 2 0 010 4z" />
                              </svg>
                            </button>
                          </div>
                          {presetMenuId === preset.id && (
                            <div className="absolute left-0 top-full z-20 mt-1 w-44 overflow-hidden rounded-lg bg-white py-1 text-sm shadow-lg ring-1 ring-gray-200">
                              <button
                                type="button"
                                onClick={() => {
                                  setPresetMenuId(null);
                                  setPresetError('');
                                  setPresetNameDraft({ id: preset.id, value: preset.name });
                                }}
                                className="block w-full px-3 py-2 text-left text-gray-800 hover:bg-gray-50 cursor-pointer"
                              >
                                Rename
                              </button>
                              <button
                                type="button"
                                onClick={() => updatePresetToCurrent(preset)}
                                disabled={presetBusy}
                                className="block w-full px-3 py-2 text-left text-gray-800 hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
                              >
                                Update to current
                              </button>
                              <button
                                type="button"
                                onClick={() => deletePreset(preset)}
                                disabled={presetBusy}
                                className="block w-full px-3 py-2 text-left text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {presetError && <p className="mt-2 text-xs font-medium text-red-600">{presetError}</p>}
                </div>

                {/* Tags */}
              <div className="mb-6 rounded-2xl ring-1 ring-purple-200/70 bg-gradient-to-br from-purple-50/60 to-white p-4 sm:p-5 shadow-sm">
                <div className="mb-4 flex items-center gap-2.5">
                  <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5a1.99 1.99 0 011.414.586l7 7a2 2 0 010 2.828l-5 5a2 2 0 01-2.828 0l-7-7A1.99 1.99 0 015 10V5a2 2 0 012-2z" />
                    </svg>
                  </span>
                  <h3 className="text-base font-semibold bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">Tags</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    'Approved', 'Approved Me', 'Not Approved', 'Liked', 'Liked Me',
                    'Matched', 'Hot', 'Maybe', 'Saved', 'Hide'
                  ].map((tag) => {
                    const active = pendingFilters.tags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleFilterTagToggle(tag)}
                        className={`group relative inline-flex items-center gap-1.5 sm:gap-2 pl-1 pr-2.5 py-1 sm:pl-1.5 sm:pr-4 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                          active
                            ? 'bg-white shadow-sm ring-1 ring-purple-300 hover:ring-purple-500'
                            : 'bg-white/60 ring-1 ring-purple-200/60 hover:ring-purple-300 hover:bg-white'
                        }`}
                      >
                        <span className={`flex items-center justify-center w-6 h-6 rounded-full text-white transition-all ${
                          active
                            ? 'bg-gradient-to-br from-purple-600 to-purple-900 shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]'
                            : 'bg-purple-200'
                        }`}>
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d={active ? 'M5 13l4 4L19 7' : 'M12 4v16m8-8H4'} />
                          </svg>
                        </span>
                        <span className={active ? 'bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent' : 'text-purple-900/70'}>
                          {getFilterTagLabel(tag)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
{/* Required Section — grouped card */}
                <div className="mb-8 rounded-2xl ring-1 ring-purple-200/70 bg-gradient-to-br from-purple-50/60 to-white p-5 shadow-sm">
                  {/* Header */}
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                      <span className="flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </span>
                      <h4 className="text-sm sm:text-base font-semibold bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent">Required Questions</h4>
                      <InfoTip label="About required questions" align="right">
                        <div className="space-y-2">
                          <div>Show compatibility based on required questions only. People are split into two groups:</div>
                          <div className="flex items-start gap-2">
                            <span className="mt-1 flex shrink-0"><RingDot variant="complete" /></span>
                            <span><span className="font-semibold">Complete:</span> answered all required questions</span>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="mt-1 flex shrink-0"><RingDot variant="pending" /></span>
                            <span><span className="font-semibold">Pending:</span> has not answered all required questions</span>
                          </div>
                        </div>
                      </InfoTip>
                    </div>
                    <button
                      type="button"
                      onClick={toggleRequiredOnly}
                      className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
                      style={{ backgroundColor: pendingFilters.requiredOnly ? '#672DB7' : '#ADADAD' }}
                      aria-pressed={pendingFilters.requiredOnly}
                    >
                      <span
                        className="inline-block h-5 w-5 transform rounded-full bg-white transition-transform"
                        style={{ transform: pendingFilters.requiredOnly ? 'translateX(20px)' : 'translateX(2px)' }}
                      />
                    </button>
                  </div>

                  {/* Scope picker (only when Required is on) */}
                  {pendingFilters.requiredOnly && (
                    <div className="mb-4">
                      <div className="inline-flex w-full min-w-0 items-center bg-white rounded-lg p-1.5 ring-1 ring-purple-200">
                        <button
                          type="button"
                          onClick={() => handleRequiredScopeChange('my')}
                          className={`flex-1 min-w-0 px-2 sm:px-6 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                            (pendingFilters.requiredScope ?? 'my') === 'my'
                              ? 'bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-sm'
                              : 'text-purple-900 hover:bg-purple-50'
                          }`}
                        >
                          My Required
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequiredScopeChange('their')}
                          className={`flex-1 min-w-0 px-2 sm:px-6 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                            (pendingFilters.requiredScope ?? 'my') === 'their'
                              ? 'bg-gradient-to-br from-purple-600 to-purple-900 text-white shadow-sm'
                              : 'text-purple-900 hover:bg-purple-50'
                          }`}
                        >
                          Their Required
                        </button>
                      </div>
                      {/* Captioned like the profile's My / Their Required picker. */}
                      <p className="mt-2 px-1 text-xs text-purple-900/60">
                        {(pendingFilters.requiredScope ?? 'my') === 'my'
                          ? 'Results are based on your required questions.'
                          : 'Results are based on their required questions.'}
                      </p>
                    </div>
                  )}

                  {/* Required-related tag chips */}
                  <div>
                    <div className="mb-2 flex items-center gap-2">
                      <p className="text-xs font-semibold text-purple-900/55">Show only:</p>
                      <InfoTip label="About the Show only groups" align="left" placement="top" panelClassName="w-64 sm:w-72">
                        <div className="space-y-2">
                          <div><span className="font-semibold">{REQUIRED_TAG_LABELS.Required}:</span> Users who have answered all your required questions.</div>
                          <div><span className="font-semibold">{REQUIRED_TAG_LABELS.Pending}:</span> Users who have not answered all your required questions.</div>
                          <div><span className="font-semibold">{REQUIRED_TAG_LABELS['Their Required']}:</span> Users for whom you have answered all their required questions.</div>
                          <div><span className="font-semibold">{REQUIRED_TAG_LABELS['Their Pending']}:</span> Users for whom you have not answered all their required questions.</div>
                        </div>
                      </InfoTip>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {['Required', 'Pending', 'Their Required', 'Their Pending'].map((tag) => {
                        const active = pendingFilters.tags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleFilterTagToggle(tag)}
                            className={`group relative inline-flex items-center gap-1.5 sm:gap-2 pl-1.5 pr-3 sm:pr-4 py-1.5 rounded-full whitespace-nowrap text-[11px] sm:text-sm font-semibold transition-all duration-200 cursor-pointer ${
                              active
                                ? 'bg-white shadow-sm ring-1 ring-purple-300 hover:ring-purple-500'
                                : 'bg-white/60 ring-1 ring-purple-200/60 hover:ring-purple-300 hover:bg-white'
                            }`}
                          >
                            <span className={`flex shrink-0 items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full text-white transition-all ${
                              active
                                ? 'bg-gradient-to-br from-purple-600 to-purple-900 shadow-[0_2px_6px_-1px_rgba(124,58,237,0.5)]'
                                : 'bg-purple-200'
                            }`}>
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d={active ? 'M5 13l4 4L19 7' : 'M12 4v16m8-8H4'} />
                              </svg>
                            </span>
                            <span className={`truncate ${active ? 'bg-gradient-to-r from-purple-700 to-purple-900 bg-clip-text text-transparent' : 'text-purple-900/70'}`}>
                              {getFilterTagLabel(tag)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 items-center justify-between border-t border-gray-200 bg-white p-4">
              <button
                onClick={clearAllFilters}
                className="text-gray-600 hover:text-gray-800 font-medium cursor-pointer"
              >
                Clear all
              </button>
              <button
                onClick={applyFiltersAndClose}
                className="px-6 py-2 bg-black text-white rounded-md hover:bg-gray-800 font-medium cursor-pointer"
              >
                Apply filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approval Required Popup */}
      {showApprovalPopup && (
        <div
          className="fixed inset-0 flex items-center justify-center z-[200]"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)' }}
          onClick={() => setShowApprovalPopup(false)}
        >
          <div
            className="bg-white rounded-[28px] shadow-xl w-full max-w-[340px] mx-4 p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center">
              <div className="w-14 h-14 mx-auto mb-6 rounded-2xl bg-gray-50 flex items-center justify-center">
                <svg className="w-7 h-7 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3 tracking-tight">
                Waiting for Approval
              </h3>
              <p className="text-[15px] text-gray-500 leading-relaxed mb-8">
                You can like {popupUserName} once they approve you.
              </p>
              <button
                onClick={() => setShowApprovalPopup(false)}
                className="w-full py-3.5 text-[15px] font-medium text-white bg-black rounded-full hover:bg-gray-800 active:bg-gray-900 transition-colors"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Send Note Popup */}
      {showNotePopup && (
        <div
          className="fixed inset-0 flex items-center justify-center z-[200]"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)' }}
          onClick={() => {
            setShowNotePopup(false);
            setNoteText('');
            setPendingLikeProfileId(null);
          }}
        >
          <div
            className="bg-white rounded-[28px] shadow-xl w-full max-w-[400px] mx-4 p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-semibold text-gray-900 mb-2 tracking-tight">
              Send a Note
            </h3>
            <p className="text-[14px] text-gray-500 mb-6">
              Write something nice to stand out (optional)
            </p>
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write something nice..."
              aria-invalid={noteOverLimit}
              className={`w-full h-28 px-4 py-3 border rounded-2xl resize-none focus:outline-none focus:ring-2 focus:border-transparent text-[15px] mb-2 ${
                noteOverLimit ? 'border-red-400 focus:ring-red-500' : 'border-gray-200 focus:ring-purple-500'
              }`}
              autoFocus
            />
            <div className="text-right mb-6">
              <CharCounter value={noteText} max={MAX_LIKE_NOTE_CHARS} />
            </div>
            <div className="flex flex-col gap-3">
              <button
                onClick={handleSendLike}
                disabled={noteOverLimit}
                className="w-full py-3.5 text-[15px] font-medium text-white rounded-full hover:opacity-90 active:opacity-80 transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #A855F7 0%, #7C3AED 50%, #672DB7 100%)' }}
              >
                {noteText.trim() ? 'Send Like & Note' : 'Send Like'}
              </button>
              <button
                onClick={() => {
                  setShowNotePopup(false);
                  setNoteText('');
                  setPendingLikeProfileId(null);
                }}
                className="w-full py-3.5 text-[15px] font-medium text-gray-700 bg-gray-100 rounded-full hover:bg-gray-200 active:bg-gray-300 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Celebration */}
      <MatchCelebration
        show={showMatchCelebration}
        onClose={() => {
          setShowMatchCelebration(false);
          // After closing, check for more matches
          setTimeout(() => checkForMatchesOnLoad(), 500);
        }}
        onChat={async () => {
          if (!matchCelebrationData?.matchedUserId) return;
          const currentUserId = localStorage.getItem('user_id');
          if (!currentUserId) return;

          try {
            // Create or get existing conversation
            const conversation = await apiService.createOrGetConversation(currentUserId, matchCelebrationData.matchedUserId);
            // Navigate to the conversation
            router.push(`/chats/${conversation.id}`);
          } catch (error) {
            console.error('Error starting conversation:', error);
            // Close modal on error
            setShowMatchCelebration(false);
          }
        }}
        matchedUserId={matchCelebrationData?.matchedUserId}
        currentUserPhoto={matchCelebrationData ? localStorage.getItem('user_profile_photo') || undefined : undefined}
        matchedUserPhoto={matchCelebrationData?.matchedUserPhoto}
        matchedUserName={matchCelebrationData?.matchedUserName}
        showModal={true}
      />

      {/* Filter loading animation styles */}
      <style jsx>{`
        @keyframes filterHeartPulse {
          0%, 100% { transform: scale(1); }
          15% { transform: scale(1.18); }
          30% { transform: scale(1); }
          45% { transform: scale(1.12); }
          60% { transform: scale(1); }
        }

        @keyframes filterOrbit0 { 0% { transform: translate(-50%, -50%) rotate(0deg) translateX(60px) rotate(0deg); opacity: 0.5; } 50% { opacity: 0.9; } 100% { transform: translate(-50%, -50%) rotate(360deg) translateX(60px) rotate(-360deg); opacity: 0.5; } }
        @keyframes filterOrbit1 { 0% { transform: translate(-50%, -50%) rotate(51deg) translateX(64px) rotate(-51deg); opacity: 0.5; } 50% { opacity: 0.9; } 100% { transform: translate(-50%, -50%) rotate(411deg) translateX(64px) rotate(-411deg); opacity: 0.5; } }
        @keyframes filterOrbit2 { 0% { transform: translate(-50%, -50%) rotate(103deg) translateX(58px) rotate(-103deg); opacity: 0.5; } 50% { opacity: 0.9; } 100% { transform: translate(-50%, -50%) rotate(463deg) translateX(58px) rotate(-463deg); opacity: 0.5; } }
        @keyframes filterOrbit3 { 0% { transform: translate(-50%, -50%) rotate(154deg) translateX(66px) rotate(-154deg); opacity: 0.5; } 50% { opacity: 0.9; } 100% { transform: translate(-50%, -50%) rotate(514deg) translateX(66px) rotate(-514deg); opacity: 0.5; } }
        @keyframes filterOrbit4 { 0% { transform: translate(-50%, -50%) rotate(206deg) translateX(60px) rotate(-206deg); opacity: 0.5; } 50% { opacity: 0.9; } 100% { transform: translate(-50%, -50%) rotate(566deg) translateX(60px) rotate(-566deg); opacity: 0.5; } }
        @keyframes filterOrbit5 { 0% { transform: translate(-50%, -50%) rotate(257deg) translateX(62px) rotate(-257deg); opacity: 0.5; } 50% { opacity: 0.9; } 100% { transform: translate(-50%, -50%) rotate(617deg) translateX(62px) rotate(-617deg); opacity: 0.5; } }
        @keyframes filterOrbit6 { 0% { transform: translate(-50%, -50%) rotate(309deg) translateX(58px) rotate(-309deg); opacity: 0.5; } 50% { opacity: 0.9; } 100% { transform: translate(-50%, -50%) rotate(669deg) translateX(58px) rotate(-669deg); opacity: 0.5; } }

        @keyframes filterFadeIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }

        @keyframes filterTextFade {
          0%, 100% { opacity: 0; transform: translateY(4px); }
          15%, 85% { opacity: 1; transform: translateY(0); }
        }

        .filter-loading-overlay {
          animation: filterFadeIn 0.3s ease-out;
        }

        .filter-heart-pulse {
          animation: filterHeartPulse 1.6s ease-in-out infinite;
        }

        .filter-math-operator:nth-child(1) { animation: filterOrbit0 3.5s linear infinite both; }
        .filter-math-operator:nth-child(2) { animation: filterOrbit1 4.0s linear infinite both; }
        .filter-math-operator:nth-child(3) { animation: filterOrbit2 3.2s linear infinite both; }
        .filter-math-operator:nth-child(4) { animation: filterOrbit3 3.8s linear infinite both; }
        .filter-math-operator:nth-child(5) { animation: filterOrbit4 4.2s linear infinite both; }
        .filter-math-operator:nth-child(6) { animation: filterOrbit5 3.6s linear infinite both; }
        .filter-math-operator:nth-child(7) { animation: filterOrbit6 3.4s linear infinite both; }

        .filter-loading-text {
          animation: filterTextFade 1.5s ease-in-out infinite;
        }

        .results-heart-pulse {
          animation: filterHeartPulse 1.6s ease-in-out infinite;
        }

        .results-math-operator:nth-child(1) { animation: filterOrbit0 3.5s linear infinite both; }
        .results-math-operator:nth-child(2) { animation: filterOrbit1 4.0s linear infinite both; }
        .results-math-operator:nth-child(3) { animation: filterOrbit2 3.2s linear infinite both; }
        .results-math-operator:nth-child(4) { animation: filterOrbit3 3.8s linear infinite both; }
        .results-math-operator:nth-child(5) { animation: filterOrbit4 4.2s linear infinite both; }
        .results-math-operator:nth-child(6) { animation: filterOrbit5 3.6s linear infinite both; }
        .results-math-operator:nth-child(7) { animation: filterOrbit6 3.4s linear infinite both; }

        .results-loading-text {
          animation: filterTextFade 1.5s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <ProtectedPageGate>
      <ResultsPageContent />
    </ProtectedPageGate>
  );
}
