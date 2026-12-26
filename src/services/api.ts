// Type definitions for API responses
import { API_BASE_URL as CONFIG_API_BASE_URL } from '@/config/api';
import { clearStoredIdentity, getStoredUserId } from '@/utils/userSession';
import type { CompatibilityRanges, ResultsFilters } from '@/constants/resultsFilters';

export interface UserPicture {
  id: string;
  image_url: string;
  order: number;
  created_at?: string;
}

/** What the server reports after an admin hard-deletes a user. */
export interface DeleteUserResult {
  status: string;
  deleted_user_id: string;
  deleted_user: string;
  deleted_rows: number;
  /** Row counts keyed by Django model label, e.g. { "api.UserAnswer": 7 }. */
  deleted_by_model: Record<string, number>;
}

export const MAX_USER_PICTURES = 5;
export const MAX_PROFILE_PROMPTS = 6;
export const MAX_WRITTEN_PROFILE_PROMPTS = 3;
export const MAX_VOICE_PROFILE_PROMPTS = 1;
export const MAX_VIDEO_PROFILE_PROMPTS = 1;
export const MAX_POLL_PROFILE_PROMPTS = 1;
export const MAX_WRITTEN_PROMPT_CHARS = 150;
export const MAX_PROMPT_MEDIA_SECONDS = 30;
export const MAX_POLL_COMMENT_CHARS = 200;

// Free-text length limits — keep in sync with the backend
// (User.tagline / User.bio / UserAnswer.me_note / Post.MAX_BODY_LENGTH).
export const MAX_TAGLINE_CHARS = 40;
export const MAX_BIO_CHARS = 3000;
export const MAX_ANSWER_NOTE_CHARS = 160;
export const MAX_POST_CHARS = 160;
export const MAX_POST_COMMENT_CHARS = 1000;
export const MAX_LIKE_NOTE_CHARS = 200;
export const MAX_POLL_OPTION_CHARS = 80;

export type ProfilePromptType = 'written' | 'voice' | 'video' | 'poll';

export interface PromptTemplate {
  id: string;
  text: string;
  category: string;
  is_active: boolean;
  order: number;
  created_at?: string;
}

export interface RestrictedWord {
  id: string;
  word: string;
  severity: 'low' | 'medium' | 'high';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PromptPollVote {
  id: string;
  prompt: string;
  voter: {
    id: string;
    username: string;
    first_name?: string;
    last_name?: string;
    profile_photo?: string | null;
  };
  selected_option_index: number;
  selected_option_text: string;
  comment: string;
  created_at: string;
  updated_at: string;
}

export interface UserProfilePrompt {
  id: string;
  user: string;
  template: PromptTemplate;
  prompt_type: ProfilePromptType;
  order: number;
  written_answer: string;
  media_url: string;
  media_duration_seconds?: string | number | null;
  poll_options: string[];
  is_active: boolean;
  viewer_vote?: PromptPollVote | null;
  poll_votes?: PromptPollVote[];
  created_at?: string;
  updated_at?: string;
}

export interface ProfilePromptPayload {
  template_id: string;
  prompt_type: ProfilePromptType;
  written_answer?: string;
  media_url?: string;
  media_duration_seconds?: number | null;
  poll_options?: string[];
}

// ----- Feed -----
export const MAX_POST_IMAGES = 5;

export interface PostImageData {
  id: string;
  image_url: string;
  order: number;
}

export interface ReactionSummary {
  like: number;
  dislike: number;
}

export interface FeedAuthor {
  id: string;
  username: string;
  first_name?: string;
  last_name?: string;
  profile_photo?: string | null;
  pictures?: UserPicture[];
}

export type PostVisibility = 'all' | 'approved' | 'liked' | 'matched';

export interface Post {
  id: string;
  author: FeedAuthor;
  body: string;
  visibility: PostVisibility;
  created_at: string;
  updated_at: string;
  edited_count: number;
  images: PostImageData[];
  hashtags: string[];
  reaction_summary: ReactionSummary;
  viewer_reaction: 'like' | 'dislike' | null;
  comment_count: number;
  is_own: boolean;
}

export interface HashtagCategory {
  tag: string;
  count: number;
}

export interface PostComment {
  id: string;
  post: string;
  author: FeedAuthor;
  body: string;
  created_at: string;
  updated_at: string;
  is_deleted?: boolean;
  post_preview?: {
    id: string;
    body: string;
    created_at: string;
    author: FeedAuthor;
  };
}

export interface PostRevision {
  id: string;
  body: string;
  edited_at: string;
}

export type FeedActivityKind = 'bio_updated' | 'photo_added' | 'primary_photo_changed' | 'question_answered';

export interface FeedActivity {
  id: string;
  user: FeedAuthor;
  kind: FeedActivityKind;
  payload: Record<string, unknown>;
  created_at: string;
  /**
   * Set when the backend rolled a run of this person's activity into one entry — e.g. the
   * fourteen answers a new signup produces during onboarding. Absent for a single entry.
   */
  group_count?: number;
  /** The first few payloads of the group; `group_count` is the true total. */
  group_payloads?: Array<Record<string, unknown>>;
}

export type FeedAudience = 'all' | 'matches' | 'approved' | 'liked';

export interface FeedItem {
  kind: 'post' | FeedActivityKind;
  created_at: string;
  post?: Post;
  activity?: FeedActivity;
}

/** Someone whose name or username matched a feed search. */
export interface FeedPerson {
  id: string;
  username: string;
  first_name?: string;
  last_name?: string;
  profile_photo?: string | null;
}

export interface FeedResponse {
  results: FeedItem[];
  has_next: boolean;
  page: number;
  audience: FeedAudience;
  /** People the search matched by name or username; page 1 of a search only. */
  people?: FeedPerson[];
}

export type FeedVisibility = 'none' | 'all' | 'approved' | 'liked' | 'matched';

export interface UserRestrictionHistory {
  id: string;
  restriction_type: string;
  duration_days?: number | null;
  reason?: string;
  reason_detail?: string;
  restricted_at: string;
  expires_at?: string | null;
  ended_at?: string | null;
  end_reason?: 'active' | 'expired' | 'removed' | 'replaced' | string;
  moderator_notes?: string;
}

export interface DummyApprovalStats {
  total: number;
  approval_on: number;
  approval_off: number;
}

export interface SavedResultFilter {
  id: string;
  name: string;
  filters: ResultsFilters;
  created_at: string;
  updated_at: string;
}

export interface ActiveLimitStats {
  dummies_enabled: number;
  dummies_disabled: number;
  /** Real users and admins, which the limit never disables. */
  untouched_users: number;
  questions_enabled: number;
  questions_disabled: number;
}

export interface ApiUser {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  profile_photo?: string;
  age?: number;
  city?: string;
  bio?: string;
  live?: string;
  date_joined?: string;
  is_banned?: boolean;
  restriction_type?: string;
  restriction_duration?: number;
  restriction_reason?: string;
  restriction_reason_detail?: string;
  restriction_date?: string;
  questions_answered_count?: number;
  is_online?: boolean;
  is_admin?: boolean;
  is_dummy?: boolean;
  last_active?: string | null;
  has_pending_reports?: boolean;
  mandatory_questions_complete?: boolean;
  require_answers_for_likes?: boolean;
  require_approval_for_likes?: boolean;
  share_answers?: FeedVisibility;
  feed_visibility_bio?: FeedVisibility;
  feed_visibility_photo?: FeedVisibility;
  feed_visibility_question?: FeedVisibility;
  note_visibility?: FeedVisibility;
  importance_exclusion_values?: number[];
  pictures?: UserPicture[];
  profile_prompts?: UserProfilePrompt[];
  restriction_history?: UserRestrictionHistory[];
  question_answers?: {
    male?: number | null;
    female?: number | null;
    friend?: number | null;
    hookup?: number | null;
    date?: number | null;
    partner?: number | null;
  };
}

export interface UserAnswer {
  id: string;
  user: ApiUser;
  question: Question;
  me_answer: number;
  me_open_to_all?: boolean;
  me_importance: number;
  me_share?: boolean;
  /** Empty string when the viewer is not permitted to see it (stripped server-side). */
  me_note?: string;
  me_note_updated_at?: string | null;
  looking_for_answer: number;
  looking_for_open_to_all?: boolean;
  looking_for_importance: number;
  looking_for_share?: boolean;
  excluded_answer_values?: number[];
  /** The Them range scoring uses (backend answer_scale.them_range). */
  looking_for_min?: number;
  looking_for_max?: number;
  // Legacy: is_required_for_me is no longer on UserAnswer; use UserRequiredQuestion / getRequiredQuestionIds
  me_multiplier?: number;
  looking_for_multiplier?: number;
}

/** List item from GET /user-required-questions/ */
export interface UserRequiredQuestionItem {
  id: number;
  user: string;
  question: string;
  question_id: string;
  created_at?: string;
}

export interface Question {
  id: string;
  question_name?: string;
  question_number?: number;
  group_number?: number;
  group_name?: string;
  group_name_text?: string;
  question_type?: string;
  text: string;
  tags: Array<{ id: number; name: string }>;
  answers: Array<{
    id?: string;
    value: string | number;
    answer_text?: string | null;
    order?: number;
  }>;
  is_required_for_match: boolean;
  is_approved: boolean;
  skip_me: boolean;
  skip_looking_for: boolean;
  open_to_all_me: boolean;
  open_to_all_looking_for: boolean;
  is_group: boolean;
  submitted_by?: Pick<ApiUser, 'id' | 'username' | 'first_name' | 'last_name'> | null;
  created_at: string;
  updated_at: string;
}

export interface QuestionMetadata {
  distinct_question_numbers: number[];
  total_question_groups: number;
  mandatory_question_numbers?: number[];
  answer_counts: Record<number, number>;
}

export interface CompatibilityResult {
  // Regular compatibility scores
  overall_compatibility: number;
  compatible_with_me: number;
  im_compatible_with: number;
  mutual_questions_count: number;
  // Required compatibility scores
  required_overall_compatibility?: number;
  required_compatible_with_me?: number;
  required_im_compatible_with?: number;
  /** Their Required: compatibility calculated only on the other user's required questions */
  their_required_compatibility?: number;
  my_required_overall_compatibility?: number;
  my_required_compatible_with_me?: number;
  my_required_im_compatible_with?: number;
  their_required_overall_compatibility?: number;
  their_required_compatible_with_me?: number;
  their_required_im_compatible_with?: number;
  required_mutual_questions_count?: number;
  required_completeness_ratio?: number;
}

export interface Notification {
  id: string;
  recipient: ApiUser;
  sender: ApiUser;
  notification_type: 'approve' | 'like' | 'match' | 'note' | 'prompt_poll' | 'question_prompt';
  note?: string;
  is_read: boolean;
  created_at: string;
  related_user_result?: string;
  related_prompt_poll_vote?: PromptPollVote;
  /** For question_prompt: the question the sender asked the recipient to answer. */
  related_question?: Pick<
    Question,
    'id' | 'question_number' | 'question_name' | 'question_type' | 'group_name' | 'group_name_text' | 'text'
  > | null;
}

/** One of the viewer's answers that excludes people from Results (GET /answers/exclusions/). */
export interface AnswerExclusion {
  answer_id: string;
  question: Pick<
    Question,
    'id' | 'question_number' | 'question_name' | 'question_type' | 'group_name' | 'group_name_text' | 'text'
  > & { group_number?: number | null };
  me_answer: number;
  excluded_answer_values: number[];
  allowed_values: number[];
  /** The viewer's own answer, which can't be excluded. */
  blocked_values: number[];
  value_labels: Record<string, string>;
}

export interface Message {
  id: string;
  conversation?: string;
  sender: ApiUser;
  receiver: ApiUser;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface LastMessage {
  id: string;
  content: string;
  sender_id: string;
  created_at: string;
  is_read: boolean;
}

export interface Conversation {
  id: string;
  participant1: ApiUser;
  participant2: ApiUser;
  other_participant?: ApiUser;
  last_message?: LastMessage;
  unread_count: number;
  created_at: string;
  updated_at: string;
}

export interface BroadcastMessage {
  content: string;
  recipient_count: number;
  sent_at: string;
}

interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

const API_BASE_URL = CONFIG_API_BASE_URL;

type ApiErrorPayload = {
  error?: unknown;
  message?: unknown;
  detail?: unknown;
  non_field_errors?: unknown;
};

function stringifyApiErrorValue(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    const parts = value
      .map((item) => stringifyApiErrorValue(item))
      .filter((item): item is string => Boolean(item));
    return parts.length > 0 ? parts.join(', ') : null;
  }
  if (typeof value === 'object') {
    const parts = Object.values(value)
      .map((item) => stringifyApiErrorValue(item))
      .filter((item): item is string => Boolean(item));
    return parts.length > 0 ? parts.join(', ') : null;
  }
  return String(value);
}

async function getApiErrorMessage(response: Response): Promise<string> {
  const fallback = `API request failed: ${response.status} ${response.statusText}`;
  const contentType = response.headers.get('content-type') || '';

  try {
    if (contentType.includes('application/json')) {
      const payload = await response.json() as ApiErrorPayload;
      return (
        stringifyApiErrorValue(payload.message) ||
        stringifyApiErrorValue(payload.error) ||
        stringifyApiErrorValue(payload.detail) ||
        stringifyApiErrorValue(payload.non_field_errors) ||
        stringifyApiErrorValue(payload) ||
        fallback
      );
    }

    const text = await response.text();
    return text.trim() || fallback;
  } catch {
    return fallback;
  }
}

/**
 * True when `endpoint` addresses the signed-in user's own record, e.g.
 * `/users/<storedId>/pictures/`. Used to tell "my account is gone" apart from "the person
 * I was looking at is gone" — only the former should log us out.
 */
function endpointTargetsStoredUser(endpoint: string): boolean {
  const storedId = getStoredUserId();
  if (!storedId) return false;
  return endpoint.startsWith(`/users/${storedId}/`) || endpoint === `/users/${storedId}`;
}


/**
 * True when the server says this browser has no signed-in session. The site keeps the user id
 * in localStorage much longer than the server session lasts (two weeks), so pages kept
 * loading off the id while anything that needs the session failed with a vague error.
 * Banned or disabled accounts get a 403 with a different (or no) message, so they don't match.
 */
async function isSignedOutResponse(response: Response): Promise<boolean> {
  if (response.status !== 401 && response.status !== 403) return false;
  try {
    const payload = await response.clone().json() as { detail?: unknown; error?: unknown };
    return payload?.detail === 'Authentication credentials were not provided.'
      || payload?.error === 'Authentication required';
  } catch {
    return false;
  }
}

let redirectingToLogin = false;

/** Forget the stale sign-in and send the person to log in again, once. */
function sendToLoginAfterExpiry(): void {
  if (typeof window === 'undefined' || redirectingToLogin) return;
  if (window.location.pathname.startsWith('/auth/login')) return;
  redirectingToLogin = true;
  clearStoredIdentity();
  window.location.assign('/auth/login?expired=1');
}

export interface UnseenMatch {
  id: string;
  name: string;
  profile_photo: string | null;
}

class ApiService {
  /** A CSRF token for member-session writes. Fetch it ahead of time for a write that must
   *  survive leaving the page (see saveQuestion). */
  async getCsrfToken(): Promise<string> {
    const csrfResponse = await fetch('/member-api/auth/csrf/', { cache: 'no-store' });
    if (!csrfResponse.ok) throw new Error('Could not verify your session. Please try again.');
    const { csrf_token } = await csrfResponse.json();
    return csrf_token;
  }

  /** POST as the signed-in member and hand back the raw response, for callers that read the
   *  status and error codes themselves (likes, hides, notes). */
  async memberPost(endpoint: string, data: Record<string, unknown>): Promise<Response> {
    return fetch(`/member-api${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': await this.getCsrfToken() },
      body: JSON.stringify(data),
      cache: 'no-store',
    });
  }

  /** A match this member hasn't been shown yet (optionally with one person), or null. The server
   *  marks it shown as it answers, so the pop-up appears once per match on any browser. */
  async claimMatchCelebration(userId: string, matchedUserId?: string): Promise<UnseenMatch | null> {
    try {
      const response = await this.memberPost('/results/claim_match_celebration/', {
        user_id: userId,
        ...(matchedUserId && { result_user_id: matchedUserId }),
      });
      return response.ok ? (await response.json()).match : null;
    } catch (error) {
      console.error('Error checking for new matches:', error);
      return null;
    }
  }

  private async request(
    endpoint: string, method: string, data?: Record<string, unknown>, memberSession = false,
    { csrfToken, keepalive = false }: { csrfToken?: string; keepalive?: boolean } = {},
  ): Promise<unknown> {
    const url = `${memberSession ? '/member-api' : API_BASE_URL}${endpoint}`;
    const headers: HeadersInit = {};

    if (method !== 'GET' || data) {
      headers['Content-Type'] = 'application/json';
    }

    if (memberSession && method !== 'GET') {
      headers['X-CSRFToken'] = csrfToken || await this.getCsrfToken();
    }

    const options: RequestInit = { method, headers };
    if (memberSession) options.cache = 'no-store';
    if (keepalive) options.keepalive = true;

    if (data) {
      options.body = JSON.stringify(data);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      // A 404 on our OWN id means the account behind the stored session is gone — deleted,
      // or a stale id left over from an earlier signup. Every subsequent call would fail
      // the same way, so drop the identity rather than let the user keep acting on it.
      if (response.status === 404 && endpointTargetsStoredUser(endpoint)) {
        clearStoredIdentity();
      }
      // Session-only requests (everything but sign-in itself) mean the session has expired.
      if (memberSession && !endpoint.startsWith('/auth/') && await isSignedOutResponse(response)) {
        sendToLoginAfterExpiry();
      }
      const error = new Error(await getApiErrorMessage(response));
      (error as Error & { status?: number }).status = response.status;
      throw error;
    }

    // Handle 204 No Content responses (no body)
    if (response.status === 204) {
      return null;
    }

    // Check if response has content before parsing JSON
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const text = await response.text();
      return text ? JSON.parse(text) : null;
    }

    return null;
  }

  // Helper method to fetch all pages
  private async fetchAllPages<T>(endpoint: string): Promise<T[]> {
    let allResults: T[] = [];
    let page = 1;
    // The API supports up to 1,000 rows per page. Large dashboard datasets
    // otherwise require 10+ sequential requests and leave the UI loading.
    const pageSize = 1000;
    
    console.log('=== fetchAllPages DEBUG ===');
    console.log('API_BASE_URL:', API_BASE_URL);
    console.log('endpoint:', endpoint);
    
    while (true) {
      // Properly construct URL with pagination parameters
      const separator = endpoint.includes('?') ? '&' : '?';
      const url = `${API_BASE_URL}${endpoint}${separator}page=${page}&page_size=${pageSize}`;
      
      console.log('=== FETCH ATTEMPT ===');
      console.log(`Constructing URL: "${API_BASE_URL}" + "${endpoint}" + "${separator}page=${page}&page_size=${pageSize}"`);
      console.log(`Final URL: "${url}"`);
      console.log('About to fetch from:', url);
      
      try {
        console.log('Calling fetch...');
        const response = await fetch(url, {
          method: 'GET'
        });
        
        console.log('Fetch completed!');
        console.log('Response URL:', response.url);
        console.log('Response status :', response.status);
        console.log('Response statusText:', response.statusText);
        
        if (!response.ok) {
          console.error('=== RESPONSE ERROR ===');
          console.error('Expected URL:', url);
          console.error('Actual response URL:', response.url);
          console.error('Status:', response.status, response.statusText);
          throw new Error(`API request failed: ${response.status} ${response.statusText}`);
        }
        
        const data = await response.json() as PaginatedResponse<T>;
        allResults = allResults.concat(data.results);
        
        console.log(`Page ${page}: got ${data.results.length} items, total: ${allResults.length}`);
        console.log('Has next page:', !!data.next);
        
        // If there's no next page, we're done
        if (!data.next) {
          console.log('No next page found, stopping pagination');
          break;
        }
        
        page++;
      } catch (error) {
        console.error('=== FETCH ERROR ===');
        console.error('Error:', error);
        console.error('URL that failed:', url);
        throw error;
      }
    }
    
    console.log(`=== FETCH COMPLETE ===`);
    console.log(`Fetched ${allResults.length} total items from ${endpoint}`);
    return allResults;
  }

  // Dashboard methods
  async getRestrictedUsers(): Promise<ApiUser[]> {
    return this.request('/users/restricted/', 'GET') as Promise<ApiUser[]>;
  }

  async getReportedUsers(): Promise<unknown[]> {
    return this.request('/reports/reported_users/', 'GET') as Promise<unknown[]>;
  }

  async restrictUser(userId: string, data: Record<string, unknown>): Promise<unknown> {
    return this.request(`/users/${userId}/restrict/`, 'POST', data);
  }

  async removeRestriction(userId: string, data?: { description?: string }): Promise<unknown> {
    return this.request(`/users/${userId}/remove_restriction/`, 'POST', data);
  }

  async impostorLogin(adminUserId: string, targetUserId: string): Promise<Record<string, unknown>> {
    return this.request('/auth/impostor-login/', 'POST', { admin_user_id: adminUserId, target_user_id: targetUserId }, true) as Promise<Record<string, unknown>>;
  }

  async impostorExit(adminUserId: string): Promise<Record<string, unknown>> {
    return this.request('/auth/impostor-exit/', 'POST', { admin_user_id: adminUserId }, true) as Promise<Record<string, unknown>>;
  }

  async getPictureModerationQueue(adminUserId: string): Promise<unknown[]> {
    // The /queue/ endpoint returns a plain array, not a paginated response
    return this.request(`/picture-moderation/queue/?user_id=${adminUserId}`, 'GET') as Promise<unknown[]>;
  }

  async approvePicture(moderationId: string, adminUserId: string): Promise<unknown> {
    return this.request(`/picture-moderation/${moderationId}/approve/`, 'POST', { user_id: adminUserId });
  }

  async rejectPicture(moderationId: string, adminUserId: string, reason?: string): Promise<unknown> {
    return this.request(`/picture-moderation/${moderationId}/reject/`, 'POST', { user_id: adminUserId, reason });
  }

  async getRestrictedWords(adminUserId: string): Promise<RestrictedWord[]> {
    return this.fetchAllPages<RestrictedWord>(
      `/restricted-words/?user_id=${encodeURIComponent(adminUserId)}`
    );
  }

  async createRestrictedWord(
    adminUserId: string,
    data: Pick<RestrictedWord, 'word' | 'severity' | 'is_active'>
  ): Promise<RestrictedWord> {
    return this.request('/restricted-words/', 'POST', {
      ...data,
      user_id: adminUserId,
    }) as Promise<RestrictedWord>;
  }

  async updateRestrictedWord(
    adminUserId: string,
    wordId: string,
    data: Partial<Pick<RestrictedWord, 'word' | 'severity' | 'is_active'>>
  ): Promise<RestrictedWord> {
    return this.request(`/restricted-words/${wordId}/`, 'PATCH', {
      ...data,
      user_id: adminUserId,
    }) as Promise<RestrictedWord>;
  }

  async deleteRestrictedWord(adminUserId: string, wordId: string): Promise<void> {
    return this.request(
      `/restricted-words/${wordId}/?user_id=${encodeURIComponent(adminUserId)}`,
      'DELETE'
    ) as Promise<void>;
  }

  async resolveReport(reportId: string, action: string, duration?: number): Promise<unknown> {
    const data: Record<string, unknown> = { action };
    if (duration !== undefined) data.duration = duration;
    return this.request(`/reports/${reportId}/resolve/`, 'POST', data);
  }

  // Calculation methods
  async getUsers(): Promise<ApiUser[]> {
    return this.fetchAllPages<ApiUser>('/users/');
  }

  async getAdminProfiles(): Promise<ApiUser[]> {
    return this.request('/users/admin_profiles/', 'GET') as Promise<ApiUser[]>;
  }

  /** Admin only: how many dummy accounts require approval for likes. */
  async getDummyApprovalStats(adminUserId: string): Promise<DummyApprovalStats> {
    return this.request(
      `/users/dummy_approval/?user_id=${encodeURIComponent(adminUserId)}`,
      'GET'
    ) as Promise<DummyApprovalStats>;
  }

  /** Admin only: turn approval-for-likes on or off for every dummy account. */
  async setDummyApproval(
    adminUserId: string,
    enabled: boolean
  ): Promise<DummyApprovalStats & { updated: number }> {
    return this.request('/users/dummy_approval/', 'POST', {
      user_id: adminUserId,
      require_approval_for_likes: enabled,
    }) as Promise<DummyApprovalStats & { updated: number }>;
  }

  /** The viewer's last applied Results filters ({} when they never changed them). */
  async getResultsFilters(userId: string): Promise<Partial<ResultsFilters>> {
    const data = await this.request(
      `/users/results_filters/?user_id=${encodeURIComponent(userId)}`,
      'GET', undefined, true
    ) as { filters?: Partial<ResultsFilters> };
    return data?.filters ?? {};
  }

  async editorQuestions(number?: number): Promise<EditorQuestion[]> {
    return this.request(number ? `/question-editor/${number}/` : '/question-editor/', 'GET', undefined, true) as Promise<EditorQuestion[]>;
  }

  /** With a csrfToken fetched beforehand, the save is a single keepalive request, so it still
   *  reaches the server when the editor closes by leaving the page (router.back() after a
   *  direct page load). */
  async saveQuestion(number: number, edits: Record<string, EditorEdit>, csrfToken?: string): Promise<void> {
    await this.request(`/question-editor/${number}/`, 'PUT', { edits }, true, { csrfToken, keepalive: true });
  }

  /** idealMatchQuestions: the questions shown in "My ideal match"; omit to leave them as they are. */
  async setResultsFilters(
    userId: string, filters: ResultsFilters, exclusions: Record<string, number[]> = {}, matchRanges: MatchRanges = {},
    idealMatchQuestions?: string[],
  ): Promise<void> {
    await this.request('/users/results_filters/', 'PUT', {
      user_id: userId, filters: { ...filters }, answer_exclusions: exclusions, match_ranges: matchRanges,
      ...(idealMatchQuestions ? { ideal_match_questions: idealMatchQuestions } : {}),
    }, true);
  }

  async getSavedResultFilters(userId: string): Promise<SavedResultFilter[]> {
    return this.request(
      `/saved-result-filters/?user_id=${encodeURIComponent(userId)}`,
      'GET', undefined, true
    ) as Promise<SavedResultFilter[]>;
  }

  async createSavedResultFilter(userId: string, name: string, filters: ResultsFilters): Promise<SavedResultFilter> {
    return this.request('/saved-result-filters/', 'POST', {
      user_id: userId,
      name,
      filters: { ...filters },
    }, true) as Promise<SavedResultFilter>;
  }

  async updateSavedResultFilter(
    userId: string,
    id: string,
    changes: { name?: string; filters?: ResultsFilters }
  ): Promise<SavedResultFilter> {
    return this.request(
      `/saved-result-filters/${id}/?user_id=${encodeURIComponent(userId)}`,
      'PATCH',
      { ...changes, ...(changes.filters ? { filters: { ...changes.filters } } : {}) }, true
    ) as Promise<SavedResultFilter>;
  }

  async deleteSavedResultFilter(userId: string, id: string): Promise<void> {
    await this.request(`/saved-result-filters/${id}/?user_id=${encodeURIComponent(userId)}`, 'DELETE', undefined, true);
  }

  /** Admin only: how many dummies and questions are enabled. */
  async getActiveLimits(adminUserId: string): Promise<ActiveLimitStats> {
    return this.request(
      `/users/active_limits/?user_id=${encodeURIComponent(adminUserId)}`,
      'GET'
    ) as Promise<ActiveLimitStats>;
  }

  /** Admin only: keep the youngest N dummies and the first N questions enabled. */
  async setActiveLimits(
    adminUserId: string,
    limits: { dummies?: number; questions?: number }
  ): Promise<ActiveLimitStats & { rescoring: boolean }> {
    return this.request('/users/active_limits/', 'POST', {
      user_id: adminUserId,
      ...limits,
    }) as Promise<ActiveLimitStats & { rescoring: boolean }>;
  }

  /** Admin only: turn approval-for-likes on or off for one user. */
  async setUserApproval(
    adminUserId: string,
    targetUserId: string,
    enabled: boolean
  ): Promise<{ id: string; require_approval_for_likes: boolean }> {
    return this.request(`/users/${targetUserId}/set_approval/`, 'POST', {
      user_id: adminUserId,
      require_approval_for_likes: enabled,
    }) as Promise<{ id: string; require_approval_for_likes: boolean }>;
  }

  async getUser(userId: string): Promise<ApiUser> {
    return this.request(`/users/${userId}/`, 'GET') as Promise<ApiUser>;
  }

  async updateUser(userId: string, patch: Partial<ApiUser>): Promise<ApiUser> {
    return this.request(`/users/${userId}/`, 'PATCH', patch) as Promise<ApiUser>;
  }

  /**
   * Permanently delete a user. Irreversible — it cascades to their answers, pictures,
   * results, conversations, messages, posts and reports. Use restrictUser to merely
   * block an account. `adminUserId` identifies the acting admin to the server, which
   * rejects the call with 403 if it is not an admin.
   */
  async deleteUser(userId: string, adminUserId: string): Promise<DeleteUserResult> {
    return this.request(
      `/users/${userId}/?user_id=${encodeURIComponent(adminUserId)}`,
      'DELETE'
    ) as Promise<DeleteUserResult>;
  }

  // ----- Picture gallery -----
  async getUserPictures(userId: string): Promise<UserPicture[]> {
    return this.request(`/users/${userId}/pictures/`, 'GET') as Promise<UserPicture[]>;
  }

  async addUserPicture(userId: string, imageUrl: string): Promise<UserPicture> {
    return this.request(`/users/${userId}/pictures/`, 'POST', { image_url: imageUrl }) as Promise<UserPicture>;
  }

  async deleteUserPicture(userId: string, pictureId: string): Promise<void> {
    await this.request(`/users/${userId}/pictures/${pictureId}/`, 'DELETE');
  }

  async reorderUserPictures(userId: string, orderedIds: string[]): Promise<UserPicture[]> {
    return this.request(`/users/${userId}/pictures/reorder/`, 'POST', { order: orderedIds }) as Promise<UserPicture[]>;
  }

  // ----- Profile prompts -----
  async getPromptTemplates(): Promise<PromptTemplate[]> {
    return this.fetchAllPages<PromptTemplate>('/prompt-templates/');
  }

  async getUserProfilePrompts(
    userId: string,
    options?: { viewerId?: string; includeVotes?: boolean }
  ): Promise<UserProfilePrompt[]> {
    const params = new URLSearchParams({ user_id: userId });
    if (options?.viewerId) params.set('viewer_id', options.viewerId);
    if (options?.includeVotes) {
      params.set('include_votes', 'true');
      params.set('owner_id', userId);
    }
    return this.fetchAllPages<UserProfilePrompt>(`/profile-prompts/?${params.toString()}`);
  }

  async replaceUserProfilePrompts(userId: string, prompts: ProfilePromptPayload[]): Promise<UserProfilePrompt[]> {
    return this.request('/profile-prompts/replace-set/', 'POST', { user_id: userId, editor_id: userId, prompts }) as Promise<UserProfilePrompt[]>;
  }

  async voteOnPromptPoll(
    promptId: string,
    data: { voter_id: string; selected_option_index: number; comment?: string }
  ): Promise<PromptPollVote> {
    const response = await fetch(`${API_BASE_URL}/profile-prompts/${promptId}/vote/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      let payload: { error?: string; message?: string } | null = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      const error = new Error(payload?.message || payload?.error || `API request failed: ${response.status} ${response.statusText}`);
      (error as Error & { status?: number; code?: string }).status = response.status;
      (error as Error & { status?: number; code?: string }).code = payload?.error;
      throw error;
    }

    return response.json() as Promise<PromptPollVote>;
  }

  async logOut(): Promise<void> {
    await this.request('/auth/logout/', 'POST', undefined, true);
  }

  async getExcludedSearchPreference(): Promise<{ allow_excluded_search: boolean }> {
    return this.request('/users/excluded_search_preference/', 'GET', undefined, true) as Promise<{ allow_excluded_search: boolean }>;
  }

  async setExcludedSearchPreference(enabled: boolean): Promise<void> {
    await this.request('/users/excluded_search_preference/', 'PUT', { allow_excluded_search: enabled }, true);
  }

  async getProfileAccess(userId: string, grant?: string, signal?: AbortSignal): Promise<ProfileAccess> {
    const response = await fetch(`/member-api/users/${encodeURIComponent(userId)}/profile_access/`, {
      cache: 'no-store',
      headers: grant ? { 'X-Results-Search-Grant': grant } : undefined,
      signal,
    });
    if (response.status === 404) return { available: false, reason: 'inactive' };
    if (!response.ok) throw new Error(await getApiErrorMessage(response));
    const body = await response.json();
    if (body.available === true) return { available: true, reason: null };
    const reason = ['no_match', 'hidden', 'inactive'].includes(body.reason) ? body.reason : 'inactive';
    return { available: false, reason };
  }

  async getCompatibleUsers(params: {
    compatibility_type?: string;
    compatibility_ranges?: CompatibilityRanges;
    min_compatibility?: number;
    max_compatibility?: number;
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
    page?: number;
    page_size?: number;
    sort?: string;
    tags?: string[];
    user_id?: string;
    search?: string;
    search_field?: 'name' | 'username' | 'live' | 'bio';
  }): Promise<{ results: Array<{ user: ApiUser; compatibility: CompatibilityResult; missing_required?: boolean; their_missing_required?: boolean; compatibility_non_required?: CompatibilityResult; profile_search_grant?: string }>; count: number; total_count: number; page: number; page_size: number; has_next: boolean }> {
    const queryParams = new URLSearchParams();

    if (params.compatibility_type) queryParams.append('compatibility_type', params.compatibility_type);
    if (params.compatibility_ranges) queryParams.append('compatibility_ranges', JSON.stringify(params.compatibility_ranges));
    if (params.min_compatibility !== undefined) queryParams.append('min_compatibility', params.min_compatibility.toString());
    if (params.max_compatibility !== undefined) queryParams.append('max_compatibility', params.max_compatibility.toString());
    if (params.min_age !== undefined) queryParams.append('min_age', params.min_age.toString());
    if (params.max_age !== undefined) queryParams.append('max_age', params.max_age.toString());
    if (params.min_distance !== undefined) queryParams.append('min_distance', params.min_distance.toString());
    if (params.max_distance !== undefined) queryParams.append('max_distance', params.max_distance.toString());
    if (params.required_only !== undefined) queryParams.append('required_only', params.required_only.toString());
    if (params.required_scope) queryParams.append('required_scope', params.required_scope);
    if (params.sort) queryParams.append('sort', params.sort);
    if (params.filter_required !== undefined) queryParams.append('filter_required', params.filter_required.toString());
    if (params.filter_pending !== undefined) queryParams.append('filter_pending', params.filter_pending.toString());
    if (params.filter_their_required !== undefined) queryParams.append('filter_their_required', params.filter_their_required.toString());
    if (params.filter_their_pending !== undefined) queryParams.append('filter_their_pending', params.filter_their_pending.toString());
    if (params.page) queryParams.append('page', params.page.toString());
    if (params.page_size) queryParams.append('page_size', params.page_size.toString());

    // Add tag parameters
    if (params.tags && params.tags.length > 0) {
      params.tags.forEach(tag => queryParams.append('tags', tag));
    }

    // Add user_id parameter
    if (params.user_id) {
      queryParams.append('user_id', params.user_id);
    }

    // Add search parameters
    if (params.search) {
      queryParams.append('search', params.search);
    }
    if (params.search_field) {
      queryParams.append('search_field', params.search_field);
    }

    return this.request(`/users/compatible/?${queryParams.toString()}`, 'GET', undefined, true) as Promise<{
      results: Array<{ user: ApiUser; compatibility: CompatibilityResult }>;
      count: number;
      total_count: number;
      page: number;
      page_size: number;
      has_next: boolean;
    }>;
  }

  async searchUsers(query: string, limit = 10): Promise<ApiUser[]> {
    if (!query || query.trim().length < 2) {
      return [];
    }
    
    try {
      const response = await this.request(
        `/users/search/?q=${encodeURIComponent(query)}&limit=${limit}`,
        'GET'
      ) as { results: ApiUser[] };
      const results = response.results || [];
      return limit > 0 ? results.slice(0, limit) : results;
    } catch (error) {
      console.error('Error searching users:', error);
      return [];
    }
  }

  /** @param viewerId identifies the requester so the server can decide whether to include me_note. */
  async getUserAnswers(userId: string, viewerId?: string): Promise<UserAnswer[]> {
    // For user answers, we need to handle the user parameter separately
    // because the endpoint already has query parameters
    let allResults: UserAnswer[] = [];
    let page = 1;
    const pageSize = 100;
    const maxPages = 10; // Safety limit
    
    console.log('=== getUserAnswers DEBUG ===');
    console.log('userId:', userId);
    
    while (page <= maxPages) {
      const viewerParam = viewerId ? `&user_id=${encodeURIComponent(viewerId)}` : '';
      const url = `${API_BASE_URL}/answers/?user=${userId}${viewerParam}&page=${page}&page_size=${pageSize}`;
      
      console.log('=== USER ANSWERS FETCH ATTEMPT ===');
      console.log(`Page ${page}/${maxPages} - Final URL: "${url}"`);
      console.log('Calling fetch...');
      
      try {
        const response = await fetch(url, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          }
        });
        
        console.log('Fetch completed!');
        console.log('Response URL:', response.url);
        console.log('Response status:', response.status);
        
        if (!response.ok) {
          throw new Error(`Failed to fetch user answers: ${response.status}`);
        }
        
        const data = await response.json() as PaginatedResponse<UserAnswer>;
        allResults = allResults.concat(data.results);
        
        console.log(`Page ${page}: got ${data.results.length} answers, total: ${allResults.length}`);
        console.log('Has next page:', !!data.next);
        
        // Stop if there's no next page
        if (!data.next) {
          console.log('No next page found, stopping pagination');
          break;
        }
        
        page++;
      } catch (error) {
        console.error('Error fetching user answers:', error);
        throw error;
      }
    }

    if (page > maxPages) {
      console.warn(`=== SAFETY LIMIT REACHED ===`);
      console.warn(`Stopped at ${maxPages} pages for user answers`);
    }
    
    console.log('=== USER ANSWERS FETCH COMPLETE ===');
    console.log(`Fetched ${allResults.length} total answers for user ${userId}`);
    return allResults;
  }

  async getQuestions(includeUnapproved: boolean = false, includeDisabled: boolean = false): Promise<Question[]> {
    const params = new URLSearchParams();
    if (includeUnapproved) params.set('include_unapproved', 'true');
    if (includeDisabled) params.set('include_disabled', 'true');
    const query = params.toString();
    return this.fetchAllPages<Question>(query ? `/questions/?${query}` : '/questions/');
  }

  /** Fetch question IDs the user has marked as required (UserRequiredQuestion). */
  async getRequiredQuestionIds(userId: string): Promise<string[]> {
    const allResults: UserRequiredQuestionItem[] = [];
    let url: string | null = `/user-required-questions/?user=${encodeURIComponent(userId)}&page_size=200`;
    while (url) {
      const data = await this.request(url, 'GET') as {
        results?: UserRequiredQuestionItem[];
        next?: string | null;
      };
      const results = data.results ?? [];
      allResults.push(...results);
      // next is a full URL — extract the path portion for the request helper
      if (data.next) {
        try {
          const parsed = new URL(data.next);
          url = parsed.pathname.replace(/^\/api/, '') + parsed.search;
        } catch {
          url = null;
        }
      } else {
        url = null;
      }
    }
    return allResults.map((r) => r.question_id);
  }

  async getQuestion(id: string, skipUserAnswers: boolean = true, includeUnapproved: boolean = false): Promise<Question> {
    // For edit operations, skip user_answers to improve performance
    // includeUnapproved=true allows dashboard to load draft/unapproved and disabled questions for editing
    const params = new URLSearchParams();
    if (skipUserAnswers) params.set('skip_user_answers', 'true');
    if (includeUnapproved) {
      params.set('include_unapproved', 'true');
      params.set('include_disabled', 'true');
    }
    const query = params.toString();
    const endpoint = query ? `/questions/${id}/?${query}` : `/questions/${id}/`;
    return this.request(endpoint, 'GET') as Promise<Question>;
  }

  async createQuestion(questionData: {
    text: string;
    question_name?: string;
    question_number?: number;
    group_number?: number;
    group_name?: string;
    tags: string[];
    question_type?: string;
    is_required_for_match?: boolean;
    is_approved?: boolean;
    skip_me?: boolean;
    skip_looking_for?: boolean;
    open_to_all_me?: boolean;
    open_to_all_looking_for?: boolean;
    value_label_1?: string;
    value_label_5?: string;
    answers: Array<{ value: string; answer: string }>;
  }): Promise<Question> {
    // Remove answers from the data sent to backend since Question model doesn't have answers field
    // Backend expects value_label_1 and value_label_5 instead
    const { answers: omittedAnswers, ...questionPayload } = questionData;
    void omittedAnswers;
    return this.request('/questions/', 'POST', questionPayload) as Promise<Question>;
  }

  async updateQuestion(id: string, questionData: {
    text: string;
    question_name?: string;
    question_number?: number;
    group_number?: number;
    group_name?: string;
    tags: string[];
    question_type?: string;
    is_required_for_match?: boolean;
    is_approved?: boolean;
    skip_me?: boolean;
    skip_looking_for?: boolean;
    open_to_all_me?: boolean;
    open_to_all_looking_for?: boolean;
    answers?: Array<{ value: string; answer: string }>;
  }): Promise<Question> {
    return this.request(`/questions/${id}/`, 'PUT', questionData) as Promise<Question>;
  }

  async deleteQuestion(id: string): Promise<void> {
    return this.request(`/questions/${id}/delete/`, 'DELETE') as Promise<void>;
  }

  async approveQuestion(id: string): Promise<Question> {
    return this.request(`/questions/${id}/approve/`, 'POST') as Promise<Question>;
  }

  async rejectQuestion(id: string): Promise<Question> {
    return this.request(`/questions/${id}/reject/`, 'POST') as Promise<Question>;
  }

  async toggleQuestionApproval(id: string, isApproved: boolean): Promise<Question> {
    return this.request(`/questions/${id}/`, 'PATCH', { is_approved: isApproved }) as Promise<Question>;
  }

  async getQuestionMetadata(): Promise<QuestionMetadata> {
    return this.request('/questions/metadata/', 'GET') as Promise<QuestionMetadata>;
  }

  async calculateCompatibility(user1Id: string, user2Id: string): Promise<CompatibilityResult> {
    return this.request('/compatibilities/calculate/', 'POST', {
      user1_id: user1Id,
      user2_id: user2Id
    }) as Promise<CompatibilityResult>;
  }

  async getDashboardStats(): Promise<{
    total_users: number;
    daily_active_users: number;
    weekly_active_users: number;
    monthly_active_users: number;
    new_users_this_year: number;
    total_matches: number;
    total_likes: number;
    total_approves: number;
  }> {
    return this.request('/stats/dashboard/', 'GET') as Promise<{
      total_users: number;
      daily_active_users: number;
      weekly_active_users: number;
      monthly_active_users: number;
      new_users_this_year: number;
      total_matches: number;
      total_likes: number;
      total_approves: number;
    }>;
  }

  async getTimeseriesData(
    periodOrStartDate?: number | string,
    endDate?: string
  ): Promise<{
    period: number;
    start_date: string;
    end_date: string;
    data: Array<{
      date: string;
      users: number;
      approves: number;
      likes: number;
      matches: number;
      new_users: number;
    }>;
  }> {
    let url = '/stats/timeseries/';

    if (typeof periodOrStartDate === 'string' && endDate) {
      // Use date range
      url += `?start_date=${periodOrStartDate}&end_date=${endDate}`;
    } else if (typeof periodOrStartDate === 'number') {
      // Use period
      url += `?period=${periodOrStartDate}`;
    } else {
      // Default to 30 days
      url += '?period=30';
    }

    return this.request(url, 'GET') as Promise<{
      period: number;
      start_date: string;
      end_date: string;
      data: Array<{
        date: string;
        users: number;
        approves: number;
        likes: number;
        matches: number;
        new_users: number;
      }>;
    }>;
  }

  // Settings methods
  async changeEmail(data: { current_email: string; current_password: string; new_email: string }): Promise<{
    success: boolean;
    message: string;
    email?: string;
    error?: string;
  }> {
    try {
      return await this.request('/users/change_email/', 'POST', data) as {
        success: boolean;
        message: string;
        email?: string;
      };
    } catch (error) {
      console.error('Error changing email:', error);
      throw error;
    }
  }

  async changePassword(data: {
    current_email: string;
    current_password: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{
    success: boolean;
    message: string;
    error?: string;
  }> {
    try {
      return await this.request('/users/change_password/', 'POST', data) as {
        success: boolean;
        message: string;
      };
    } catch (error) {
      console.error('Error changing password:', error);
      throw error;
    }
  }

  // Notification methods
  async getNotifications(userId: string, page = 1, pageSize = 20): Promise<PaginatedResponse<Notification>> {
    const url = `/notifications/?user_id=${userId}&page=${page}&page_size=${pageSize}`;
    return this.request(url, 'GET') as Promise<PaginatedResponse<Notification>>;
  }

  async getUnreadNotificationCount(userId: string): Promise<{ count: number }> {
    return this.request(`/notifications/unread_count/?user_id=${userId}`, 'GET') as Promise<{ count: number }>;
  }

  async markNotificationRead(notificationId: string): Promise<Notification> {
    return this.request(`/notifications/${notificationId}/mark_read/`, 'POST') as Promise<Notification>;
  }

  async markAllNotificationsRead(userId: string): Promise<{ status: string }> {
    return this.request(`/notifications/mark_all_read/?user_id=${userId}`, 'POST') as Promise<{ status: string }>;
  }

  /** Ask `recipientId` to answer a question; a repeat while the first is unread is a no-op. */
  async promptQuestion(senderId: string, recipientId: string, questionNumber: number): Promise<{ status: string; already_prompted: boolean }> {
    return this.request('/notifications/prompt_question/', 'POST', {
      user_id: senderId,
      recipient_id: recipientId,
      question_number: questionNumber,
    }) as Promise<{ status: string; already_prompted: boolean }>;
  }

  /** With `includeAll`, also returns answered questions that don't exclude anything yet. */
  async getAnswerExclusions(userId: string, includeAll = false): Promise<AnswerExclusion[]> {
    const all = includeAll ? '&all=1' : '';
    return this.request(`/answers/exclusions/?user=${userId}${all}`, 'GET') as Promise<AnswerExclusion[]>;
  }

  async updateAnswerExclusions(answerId: string, values: number[]): Promise<void> {
    await this.request(`/answers/${answerId}/`, 'PATCH', { excluded_answer_values: values });
  }

  async deleteNotification(notificationId: string): Promise<void> {
    return this.request(`/notifications/${notificationId}/`, 'DELETE') as Promise<void>;
  }

  // Conversation/Chat methods
  async getConversations(userId: string, page = 1, pageSize = 20): Promise<PaginatedResponse<Conversation>> {
    const url = `/conversations/?user_id=${userId}&page=${page}&page_size=${pageSize}`;
    return this.request(url, 'GET') as Promise<PaginatedResponse<Conversation>>;
  }

  async getConversation(conversationId: string, userId: string): Promise<Conversation> {
    return this.request(`/conversations/${conversationId}/?user_id=${userId}`, 'GET') as Promise<Conversation>;
  }

  async createOrGetConversation(userId: string, otherUserId: string): Promise<Conversation> {
    return this.request('/conversations/', 'POST', {
      user_id: userId,
      other_user_id: otherUserId
    }) as Promise<Conversation>;
  }

  async getMessages(conversationId: string, page = 1, pageSize = 50): Promise<{
    results: Message[];
    count: number;
    page: number;
    page_size: number;
    has_more: boolean;
  }> {
    const url = `/conversations/${conversationId}/messages/?page=${page}&page_size=${pageSize}`;
    return this.request(url, 'GET') as Promise<{
      results: Message[];
      count: number;
      page: number;
      page_size: number;
      has_more: boolean;
    }>;
  }

  async sendMessage(conversationId: string, senderId: string, content: string): Promise<Message> {
    return this.request(`/conversations/${conversationId}/send_message/`, 'POST', {
      sender_id: senderId,
      content: content
    }) as Promise<Message>;
  }

  async markMessagesRead(conversationId: string, userId: string): Promise<{ marked_read: number }> {
    return this.request(`/conversations/${conversationId}/mark_messages_read/`, 'POST', {
      user_id: userId
    }) as Promise<{ marked_read: number }>;
  }

  async getUnreadMessageCount(userId: string): Promise<{ count: number }> {
    return this.request(`/conversations/unread_count/?user_id=${userId}`, 'GET') as Promise<{ count: number }>;
  }

  async broadcastMessage(senderId: string, content: string): Promise<{ sent_count: number }> {
    return this.request('/conversations/broadcast/', 'POST', {
      sender_id: senderId,
      content: content
    }) as Promise<{ sent_count: number }>;
  }

  async getBroadcastHistory(userId: string, page = 1, pageSize = 10): Promise<{ results: BroadcastMessage[]; count: number; next: boolean }> {
    return this.request(`/conversations/broadcast_history/?user_id=${userId}&page=${page}&page_size=${pageSize}`, 'GET') as Promise<{ results: BroadcastMessage[]; count: number; next: boolean }>;
  }

  async getAdminConversations(userId: string, page = 1, pageSize = 20): Promise<PaginatedResponse<Conversation>> {
    const url = `/conversations/admin_conversations/?user_id=${userId}&page=${page}&page_size=${pageSize}`;
    return this.request(url, 'GET') as Promise<PaginatedResponse<Conversation>>;
  }

  async getAdminUser(): Promise<{ id: string; first_name: string }> {
    return this.request('/users/get_admin/', 'GET') as Promise<{ id: string; first_name: string }>;
  }

  // Generic CRUD operations
  async get(endpoint: string): Promise<unknown> {
    return this.request(endpoint, 'GET');
  }

  async post(endpoint: string, data: Record<string, unknown>): Promise<unknown> {
    return this.request(endpoint, 'POST', data);
  }

  async put(endpoint: string, data: Record<string, unknown>): Promise<unknown> {
    return this.request(endpoint, 'PUT', data);
  }

  async delete(endpoint: string): Promise<unknown> {
    return this.request(endpoint, 'DELETE');
  }

  // ----- Feed -----
  async getFeed(opts: {
    audience?: FeedAudience;
    page?: number;
    pageSize?: number;
    viewerId?: string;
    q?: string;
    hashtag?: string;
    authorId?: string;
  } = {}): Promise<FeedResponse> {
    const { audience = 'all', page = 1, pageSize = 20, viewerId, q, hashtag, authorId } = opts;
    const qs = new URLSearchParams({ audience, page: String(page), page_size: String(pageSize) });
    if (viewerId) qs.set('user_id', viewerId);
    if (q && q.trim()) qs.set('q', q.trim());
    if (hashtag && hashtag.trim()) qs.set('hashtag', hashtag.trim().toLowerCase().replace(/^#/, ''));
    if (authorId) qs.set('author_id', authorId);
    return this.request(`/feed/?${qs.toString()}`, 'GET') as Promise<FeedResponse>;
  }

  async getProfilePosts(profileUserId: string, viewerId: string, page = 1, pageSize = 20): Promise<FeedResponse> {
    return this.getFeed({ authorId: profileUserId, viewerId, page, pageSize });
  }

  async getFeedHashtags(viewerId?: string, limit = 20): Promise<HashtagCategory[]> {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (viewerId) qs.set('user_id', viewerId);
    return this.request(`/feed/hashtags/?${qs.toString()}`, 'GET') as Promise<HashtagCategory[]>;
  }

  async createPost(body: string, imageUrls: string[], visibility: PostVisibility = 'all', viewerId?: string): Promise<Post> {
    const payload: Record<string, unknown> = { body, image_urls: imageUrls, visibility };
    if (viewerId) payload.user_id = viewerId;
    return this.request('/posts/', 'POST', payload) as Promise<Post>;
  }

  async updatePost(postId: string, patch: { body?: string; visibility?: PostVisibility }, viewerId?: string): Promise<Post> {
    const payload: Record<string, unknown> = { ...patch };
    if (viewerId) payload.user_id = viewerId;
    return this.request(`/posts/${postId}/`, 'PATCH', payload) as Promise<Post>;
  }

  async deletePost(postId: string, viewerId?: string): Promise<void> {
    const url = viewerId ? `/posts/${postId}/?user_id=${viewerId}` : `/posts/${postId}/`;
    await this.request(url, 'DELETE');
  }

  async reactToPost(postId: string, kind: 'like' | 'dislike', viewerId?: string): Promise<Post> {
    const payload: Record<string, unknown> = { kind };
    if (viewerId) payload.user_id = viewerId;
    return this.request(`/posts/${postId}/react/`, 'POST', payload) as Promise<Post>;
  }

  async getPostRevisions(postId: string, viewerId?: string): Promise<PostRevision[]> {
    const url = viewerId ? `/posts/${postId}/revisions/?user_id=${viewerId}` : `/posts/${postId}/revisions/`;
    return this.request(url, 'GET') as Promise<PostRevision[]>;
  }

  async getPostComments(postId: string): Promise<PostComment[]> {
    return this.request(`/comments/?post=${postId}`, 'GET') as Promise<PostComment[]>;
  }

  async getProfileComments(profileUserId: string, viewerId: string): Promise<PostComment[]> {
    return this.request(`/comments/?author_id=${profileUserId}&user_id=${viewerId}`, 'GET') as Promise<PostComment[]>;
  }

  async createComment(postId: string, body: string, viewerId?: string): Promise<PostComment> {
    const payload: Record<string, unknown> = { post: postId, body };
    if (viewerId) payload.user_id = viewerId;
    return this.request('/comments/', 'POST', payload) as Promise<PostComment>;
  }

  async updateComment(commentId: string, body: string, viewerId?: string): Promise<PostComment> {
    const payload: Record<string, unknown> = { body };
    if (viewerId) payload.user_id = viewerId;
    return this.request(`/comments/${commentId}/`, 'PATCH', payload) as Promise<PostComment>;
  }

  async deleteComment(commentId: string, viewerId?: string): Promise<void> {
    const url = viewerId ? `/comments/${commentId}/?user_id=${viewerId}` : `/comments/${commentId}/`;
    await this.request(url, 'DELETE');
  }
}

export const apiService = new ApiService(); 

export type MatchSpan = [number, number];
export type MatchRanges = Record<string, MatchSpan | null>;
/** Why a profile cannot be opened; mirrors UserViewSet.profile_access. */
export type ProfileUnavailableReason = 'no_match' | 'hidden' | 'inactive';
export type ProfileAccess = { available: true; reason: null } | { available: false; reason: ProfileUnavailableReason };
export interface EditorQuestion {
  id: string;
  number: number;
  name: string;
  text: string;
  group: string;
  stops: number[];
  labels: Record<string, string>;
  skipMe: boolean;
  skipMatch: boolean;
  me: number | null;
  span: MatchSpan | null;
  active: boolean;
  /** The saved answer leaves someone out. Missing until the backend that sends it is deployed. */
  narrows?: boolean;
  /** Shown in the Results "My ideal match" section. Missing until the backend sends it. */
  onPanel?: boolean;
  importance: number;
  note: string;
  required: boolean;
  shared: boolean;
}
export type EditorEdit = Partial<Pick<EditorQuestion, 'me' | 'span' | 'importance' | 'note' | 'required' | 'shared'>>;
