import { LandingBookItem, LandingExperienceCard } from './landingTypes';

import heroCover1 from '../../assets/images/landing/hero-cover-1.jpg';
import heroCover2 from '../../assets/images/landing/hero-cover-2.jpg';
import heroCover3 from '../../assets/images/landing/hero-cover-3.jpg';
import heroCover4 from '../../assets/images/landing/hero-cover-4.svg';

import shelfCover1 from '../../assets/images/landing/shelf-cover-1.jpg';
import shelfCover2 from '../../assets/images/landing/shelf-cover-2.jpg';
import shelfCover3 from '../../assets/images/landing/shelf-cover-3.jpg';
import shelfCover4 from '../../assets/images/landing/shelf-cover-4.jpg';

import gridCover1 from '../../assets/images/landing/grid-cover-1.jpg';
import gridCover2 from '../../assets/images/landing/grid-cover-2.svg';
import gridCover3 from '../../assets/images/landing/grid-cover-3.svg';
import gridCover4 from '../../assets/images/landing/grid-cover-4.svg';

import classicSiddhartha from '../../assets/images/landing/classic-siddhartha.svg';
import classicOdyssey from '../../assets/images/landing/classic-odyssey.svg';
import classicArtOfWar from '../../assets/images/landing/classic-art-of-war.svg';
import classicSeneca from '../../assets/images/landing/classic-seneca.svg';

export const HERO_FEATURED_BOOKS: LandingBookItem[] = [
  {
    id: 'hero-meditations',
    title: 'Meditations',
    author: 'Marcus Aurelius',
    coverSrc: heroCover1,
    fallbackCoverSrc: 'https://covers.openlibrary.org/b/isbn/9780812968255-L.jpg',
    badgeText: 'EPUB • Instant',
    accentLabel: 'Free EPUB',
    category: 'Philosophy',
    firstPublishYear: 180,
    workKey: '/works/OL30687578W',
    tagline: 'Private Stoic reflections on serenity, duty, and mastering our inner judgments.',
    description:
      'Written on military campaign along the Danube frontier, Meditations contains the private spiritual exercises of Roman Emperor Marcus Aurelius on calm presence and clarity.',
  },
  {
    id: 'hero-life-solitude',
    title: 'Walden: Life in the Woods',
    author: 'Henry David Thoreau',
    coverSrc: heroCover2,
    fallbackCoverSrc: heroCover4,
    badgeText: 'EPUB • Free',
    accentLabel: 'Free EPUB',
    category: 'Philosophy',
    firstPublishYear: 1854,
    workKey: '/works/OL55649W',
    tagline: 'Living deliberately by the shores of Walden Pond, free from distraction.',
    description:
      'Henry David Thoreau chronicles two years in a quiet self-built cabin exploring voluntary simplicity, solitude, self-reliance, and thoughtful daily reading.',
  },
  {
    id: 'hero-time-machine',
    title: 'The Time Machine',
    author: 'H. G. Wells',
    coverSrc: heroCover3,
    fallbackCoverSrc: 'https://covers.openlibrary.org/b/isbn/9780141439976-L.jpg',
    badgeText: 'EPUB • PDF',
    accentLabel: 'Free EPUB/PDF',
    category: 'Sci-Fi',
    firstPublishYear: 1895,
    workKey: '/works/OL84315W',
    tagline: 'A visionary journey to the distant future of 802,701 AD.',
    description:
      'H. G. Wells pioneered modern science fiction with this thrilling chronicle of curiosity, human evolution, and uncharted time.',
  },
  {
    id: 'hero-walden-lake',
    title: 'The Prophet',
    author: 'Kahlil Gibran',
    coverSrc: heroCover4,
    fallbackCoverSrc: shelfCover4,
    badgeText: 'EPUB • Classic',
    accentLabel: 'Free EPUB',
    category: 'Poetry',
    firstPublishYear: 1923,
    workKey: '/works/OL85144W',
    tagline: 'Twenty-six timeless poetic essays on work, solitude, sorrow, and wisdom.',
    description:
      'Before boarding the ship home from Orphalese, Almustafa shares lyrical meditations on love, freedom, time, and quiet inner clarity.',
  },
];

export const POPULAR_FREE_BOOKS: LandingBookItem[] = [
  {
    id: 'pop-pride',
    title: 'Pride & Prejudice',
    author: 'Jane Austen',
    coverSrc: shelfCover1,
    badgeText: 'EPUB • PDF',
    accentLabel: 'Free EPUB/PDF',
    category: 'Fiction',
    firstPublishYear: 1813,
    tagline: 'Wit, society, and timeless romance across Georgian England.',
    description:
      'Jane Austen’s beloved novel follows Elizabeth Bennet as she navigates manners, pride, and unexpected grace in rural Hertfordshire.',
  },
  {
    id: 'pop-republic',
    title: 'The Republic',
    author: 'Plato',
    coverSrc: shelfCover2,
    badgeText: 'EPUB • PDF',
    accentLabel: 'Free EPUB/PDF',
    category: 'Philosophy',
    firstPublishYear: -375,
    tagline: 'Foundational dialogues on justice, knowledge, and the balanced soul.',
    description:
      'Plato’s enduring philosophical dialogue explores the meaning of justice, education, and wisdom through the famous allegory of the cave.',
  },
  {
    id: 'pop-crime',
    title: 'Crime & Punishment',
    author: 'Fyodor Dostoevsky',
    coverSrc: shelfCover3,
    fallbackCoverSrc: 'https://covers.openlibrary.org/b/isbn/9780140449136-L.jpg',
    badgeText: 'Free EPUB',
    accentLabel: 'Free EPUB',
    category: 'Fiction',
    firstPublishYear: 1866,
    workKey: '/works/OL102749W',
    tagline: 'A monumental psychological portrait of conscience and redemption.',
    description:
      'Dostoevsky follows impoverished former student Rodion Raskolnikov through moral torment and spiritual awakening in St. Petersburg.',
  },
  {
    id: 'pop-prophet',
    title: 'The Prophet',
    author: 'Kahlil Gibran',
    coverSrc: shelfCover4,
    fallbackCoverSrc: 'https://covers.openlibrary.org/b/isbn/9780394404288-L.jpg',
    badgeText: 'Offline Ready',
    accentLabel: 'Free EPUB',
    category: 'Poetry',
    firstPublishYear: 1923,
    workKey: '/works/OL85144W',
    tagline: 'Poetic fables on life, reflection, and spiritual freedom.',
    description:
      'Twenty-six timeless prose poems offering calm reflections on everyday human questions.',
  },
  {
    id: 'pop-meditations',
    title: 'Meditations',
    author: 'Marcus Aurelius',
    coverSrc: gridCover1,
    badgeText: 'Instant Read',
    accentLabel: 'Free EPUB',
    category: 'Philosophy',
    firstPublishYear: 180,
    workKey: '/works/OL30687578W',
    tagline: 'Stoic inner stillness for distracting days.',
    description:
      'Marcus Aurelius wrote these personal notes solely for himself to remain grounded, patient, and virtuous amid imperial responsibility.',
  },
  {
    id: 'pop-walden',
    title: 'Walden',
    author: 'Henry David Thoreau',
    coverSrc: heroCover4,
    badgeText: 'Free EPUB',
    accentLabel: 'Free EPUB',
    category: 'Philosophy',
    firstPublishYear: 1854,
    workKey: '/works/OL55649W',
    tagline: 'An experiment in deliberate living and quiet observation.',
    description:
      'A transcendentalist classic capturing seasons by Walden Pond and why deliberate solitude sharpens the mind.',
  },
  {
    id: 'pop-time-machine',
    title: 'The Time Machine',
    author: 'H. G. Wells',
    coverSrc: heroCover3,
    badgeText: 'EPUB • PDF',
    accentLabel: 'Free EPUB/PDF',
    category: 'Sci-Fi',
    firstPublishYear: 1895,
    workKey: '/works/OL84315W',
    tagline: 'Science fiction’s foundational leap across epochs.',
    description:
      'An inventor travels centuries ahead only to discover humanity split into two unexpected worlds.',
  },
  {
    id: 'pop-art-war',
    title: 'The Art of War',
    author: 'Sun Tzu',
    coverSrc: classicArtOfWar,
    badgeText: 'Free EPUB',
    accentLabel: 'Free EPUB',
    category: 'Business',
    firstPublishYear: -500,
    workKey: '/works/OL14860262W',
    tagline: 'Timeless strategic clarity and calm foresight.',
    description:
      'Sun Tzu’s concise ancient treatise distills discipline, positioning, and winning conflict through preparation.',
  },
];

export const FAVORITE_GRID_BOOKS: LandingBookItem[] = [
  {
    id: 'grid-meditations',
    title: 'Meditations',
    author: 'Marcus Aurelius',
    coverSrc: gridCover1,
    badgeText: 'EPUB',
    accentLabel: 'Free EPUB',
    category: 'Philosophy',
    firstPublishYear: 180,
    workKey: '/works/OL30687578W',
    tagline: 'Private philosophical reflections on serenity and character.',
    description:
      'Read Marcus Aurelius’s timeless Stoic journal offline in Liread with ambient audio and passage bookmarking.',
  },
  {
    id: 'grid-deep-work',
    title: 'Deep Work',
    author: 'Cal Newport',
    coverSrc: gridCover2,
    fallbackCoverSrc: 'https://covers.openlibrary.org/b/isbn/9781455586691-L.jpg',
    badgeText: 'Summary + Notes',
    accentLabel: '7m Summary',
    category: 'Habits',
    firstPublishYear: 2016,
    workKey: '/works/OL17351607W',
    tagline: 'Rules for focused success in a distracted world.',
    description:
      'Explore why sustained attention without notification interruptions is the defining creative habit of the modern era.',
  },
  {
    id: 'grid-atomic-habits',
    title: 'Atomic Habits',
    author: 'James Clear',
    coverSrc: gridCover3,
    fallbackCoverSrc: 'https://covers.openlibrary.org/b/isbn/9780735211292-L.jpg',
    badgeText: 'Summary + Tracker',
    accentLabel: '7m Summary',
    category: 'Habits',
    firstPublishYear: 2018,
    workKey: '/works/OL17930368W',
    tagline: 'Tiny daily improvements that compound over years.',
    description:
      'Turn reading into an effortless identity-based habit by stacking 15 quiet minutes daily inside Liread.',
  },
  {
    id: 'grid-creative-act',
    title: 'The Creative Act',
    author: 'Rick Rubin',
    coverSrc: gridCover4,
    fallbackCoverSrc: 'https://covers.openlibrary.org/b/isbn/9780593652886-L.jpg',
    badgeText: 'Summary + Quotes',
    accentLabel: '6m Summary',
    category: 'Art',
    firstPublishYear: 2023,
    workKey: '/works/OL27955361W',
    tagline: 'A meditative guide to noticing, presence, and creative wonder.',
    description:
      'Legendary producer Rick Rubin shares calm observations on deep listening, craft, and noticing ideas around you.',
  },
];

export const OFFLINE_CLASSICS_BOOKS: LandingBookItem[] = [
  {
    id: 'cls-siddhartha',
    title: 'Siddhartha',
    author: 'Hermann Hesse',
    coverSrc: classicSiddhartha,
    badgeText: 'Free EPUB',
    accentLabel: 'Free EPUB',
    category: 'Philosophy',
    firstPublishYear: 1922,
    tagline: 'A lyrical spiritual journey toward self-understanding by the river.',
    description:
      'Hermann Hesse’s luminous novella follows young Siddhartha as he seeks meaning beyond dogma through direct experience.',
  },
  {
    id: 'cls-odyssey',
    title: 'The Odyssey',
    author: 'Homer',
    coverSrc: classicOdyssey,
    badgeText: 'EPUB • PDF',
    accentLabel: 'Free EPUB/PDF',
    category: 'Fiction',
    firstPublishYear: -750,
    tagline: 'Odysseus’s ten-year voyage home across myth and sea.',
    description:
      'One of world literature’s greatest epics, pairing adventure, resilience, and unforgettable storytelling.',
  },
  {
    id: 'cls-seneca',
    title: 'Letters from a Stoic',
    author: 'Seneca',
    coverSrc: classicSeneca,
    badgeText: 'Free EPUB',
    accentLabel: 'Free EPUB',
    category: 'Philosophy',
    firstPublishYear: 65,
    tagline: 'Practical wisdom on time, friendship, and calm resilience.',
    description:
      'Seneca’s timeless letters to Lucilius remain some of the sharpest, most readable reflections on how to spend our hours well.',
  },
  {
    id: 'cls-art-of-war',
    title: 'The Art of War',
    author: 'Sun Tzu',
    coverSrc: classicArtOfWar,
    badgeText: 'Offline Ready',
    accentLabel: 'Free EPUB',
    category: 'Business',
    firstPublishYear: -500,
    tagline: 'Ancient Chinese principles of clarity, preparation, and adaptability.',
    description:
      'Compact enough to finish in an afternoon yet studied for millennia across leadership, diplomacy, and life.',
  },
  {
    id: 'cls-jane-eyre',
    title: 'Pride & Prejudice',
    author: 'Jane Austen',
    coverSrc: shelfCover1,
    badgeText: 'EPUB • PDF',
    accentLabel: 'Free EPUB/PDF',
    category: 'Fiction',
    firstPublishYear: 1813,
    tagline: 'Beloved Regency classic ready for instant offline reading.',
    description:
      'Download EPUB or PDF straight into your Liread shelf and bookmark your favorite witty exchanges.',
  },
  {
    id: 'cls-crime',
    title: 'Crime & Punishment',
    author: 'Fyodor Dostoevsky',
    coverSrc: shelfCover3,
    badgeText: 'Free EPUB',
    accentLabel: 'Free EPUB',
    category: 'Fiction',
    firstPublishYear: 1866,
    tagline: 'Russian literature at its most gripping and profound.',
    description:
      'Open instantly inside Liread’s customizable EPUB reader with adjustable serif typography and offline bookmarking.',
  },
  {
    id: 'cls-republic',
    title: 'The Republic',
    author: 'Plato',
    coverSrc: shelfCover2,
    badgeText: 'EPUB • PDF',
    accentLabel: 'Free EPUB/PDF',
    category: 'Philosophy',
    firstPublishYear: -375,
    tagline: 'Classical philosophy ready on desktop, phone, or off-grid.',
    description:
      'Socrates examines ethics, education, and truth with timeless Socratic clarity.',
  },
  {
    id: 'cls-meditations-2',
    title: 'Life & Solitude',
    author: 'E. V. Laurent',
    coverSrc: heroCover2,
    badgeText: 'Curated Read',
    accentLabel: 'Offline Ready',
    category: 'Mindfulness',
    firstPublishYear: 2024,
    tagline: 'Cultivating quiet space inside a noisy digital week.',
    description:
      'Explore essays and classical excerpts curated around quiet habits, deep reading, and reclaiming unhurried attention.',
  },
];

export const READER_EXPERIENCE_CARDS: LandingExperienceCard[] = [
  {
    id: 'exp-focus-shield',
    ratingStars: 5,
    quote:
      'Stay immersed without constant phone interruptions. Liread silences popups and gives a gentle 15-second pause countdown whenever you try to switch apps mid-chapter.',
    title: 'Focus Shield',
    subtitle: '15s App-Switch Guard',
    tag: 'Distraction Blocker',
  },
  {
    id: 'exp-ambient-audio',
    ratingStars: 5,
    quote:
      'Built-in Web Audio synthesis layers crisp Window Rain, Hearth Fireplace, Morning Birds, and Deep Space loops locally in your browser with zero audio files to download.',
    title: 'Ambient Soundscapes',
    subtitle: 'Zero-Data Native Audio',
    tag: 'Interactive Preview',
    supportsAudioToggle: true,
  },
  {
    id: 'exp-offline-reader',
    ratingStars: 5,
    quote:
      'Download classic EPUB and PDF editions directly or upload your own books. Pages, typography, and reading positions save securely on your device for 100% offline access.',
    title: 'Offline E-Reader',
    subtitle: 'EPUB • PDF • Local Storage',
    tag: 'Works Off-Grid',
  },
  {
    id: 'exp-zen-timer',
    ratingStars: 5,
    quote:
      'Track 15m, 30m, or 60m daily reading goals with a serene full-screen stopwatch and subtle 25-minute chimes—growing steady streaks without noisy guilt.',
    title: 'Zen Focus Timer',
    subtitle: 'Automated Habit Streaks',
    tag: 'Habit Rhythm',
  },
  {
    id: 'exp-commonplace',
    ratingStars: 5,
    quote:
      'Save memorable sentences to your private notebook or share book reflections with fellow human readers—strictly honest interactions with zero inflated numbers.',
    title: 'Commonplace Notes',
    subtitle: 'Personal Quote Archive',
    tag: 'Authentic Feed',
  },
  {
    id: 'exp-sanctuary',
    ratingStars: 5,
    quote:
      'See readers quietly focused on classics across the world at the same hour—calm digital company that encourages consistency without video calls or chat noise.',
    title: 'Live Reading Room',
    subtitle: 'Quiet Co-Reading Presence',
    tag: 'Community',
  },
];
