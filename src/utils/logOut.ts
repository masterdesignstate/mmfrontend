import { apiService } from '@/services/api';
import { clearStoredIdentity } from '@/utils/userSession';

export const LOG_OUT_ERROR = 'Could not log out. Try again.';

/**
 * Log out for real: end the server session first, then forget the identity in this browser.
 *
 * Clearing localStorage alone left the `sessionid` cookie valid on the server for two weeks,
 * so anyone on the same browser was still signed in as far as the API was concerned. Every
 * Log out button goes through here. Throws if the server could not end the session, in which
 * case nothing local is cleared and the caller should show LOG_OUT_ERROR.
 */
export async function logOut(): Promise<void> {
  await apiService.logOut();
  clearStoredIdentity();
  try {
    for (const key of ['is_impostor', 'impostor_admin_user_id', 'impostor_target_name', 'mandatory_questions_complete']) {
      localStorage.removeItem(key);
    }
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('profile_')) sessionStorage.removeItem(key);
    }
    sessionStorage.removeItem('questions_page_filters');
    sessionStorage.removeItem('questions_current_page');
  } catch {
    /* storage unavailable; the server session is already gone, which is what matters */
  }
}
