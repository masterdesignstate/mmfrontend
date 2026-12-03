const key = (profileId: string) => `results_profile_search_${profileId}`;

export function rememberProfileSearchGrant(profileId: string, grant: string) {
  sessionStorage.setItem(key(profileId), grant);
}

export function readProfileSearchGrant(profileId: string): string | undefined {
  return sessionStorage.getItem(key(profileId)) ?? undefined;
}

let lastCard: { viewer: string | null; id: string; photo: string; name: string } | undefined;

export function rememberProfileCard(id: string, photo: string, name: string) {
  lastCard = { viewer: localStorage.getItem('user_id'), id, photo, name };
}

export function profileCardBackdrop(id: string) {
  return lastCard?.id === id && lastCard.viewer === localStorage.getItem('user_id') ? lastCard : undefined;
}
