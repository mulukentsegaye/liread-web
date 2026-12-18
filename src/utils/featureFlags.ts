/**
 * Central UI feature toggles allowing temporarily hidden modules (Feed,
 * Community, Social Profiles, Instant Downloads) to remain safely preserved
 * in the codebase for future re-enablement without deleting backend logic.
 */
export const FEATURE_FLAGS = {
  ENABLE_FEED_UI: false,
  ENABLE_COMMUNITY_UI: false,
  ENABLE_SOCIAL_PROFILE_UI: false,
  ENABLE_INSTANT_DOWNLOADS: false,
} as const;
