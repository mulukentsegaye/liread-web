export interface LandingBookItem {
  id: string;
  title: string;
  author: string;
  coverSrc: string;
  fallbackCoverSrc?: string;
  badgeText: string;
  accentLabel: string;
  category: string;
  tagline: string;
  description: string;
  firstPublishYear?: number;
  workKey?: string;
}

export interface LandingExperienceCard {
  id: string;
  ratingStars: number;
  quote: string;
  title: string;
  subtitle: string;
  tag: string;
  supportsAudioToggle?: boolean;
}
