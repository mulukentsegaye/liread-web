import { LandingBookItem, LandingExperienceCard } from './landingTypes';

import meditationsCover from '../../assets/images/landing/covers/meditations.jpg';
import waldenCover from '../../assets/images/landing/covers/walden.jpg';
import timeMachineCover from '../../assets/images/landing/covers/time-machine.jpg';
import prophetCover from '../../assets/images/landing/covers/prophet.jpg';
import prideCover from '../../assets/images/landing/covers/pride-and-prejudice.jpg';
import republicCover from '../../assets/images/landing/covers/republic.jpg';
import crimeCover from '../../assets/images/landing/covers/crime-and-punishment.jpg';
import artOfWarCover from '../../assets/images/landing/covers/art-of-war.jpg';
import deepWorkCover from '../../assets/images/landing/covers/deep-work.jpg';
import atomicHabitsCover from '../../assets/images/landing/covers/atomic-habits.jpg';
import creativeActCover from '../../assets/images/landing/covers/creative-act.jpg';
import siddharthaCover from '../../assets/images/landing/covers/siddhartha.jpg';
import odysseyCover from '../../assets/images/landing/covers/odyssey.jpg';
import senecaCover from '../../assets/images/landing/covers/seneca-letters.jpg';
import frankensteinCover from '../../assets/images/landing/covers/frankenstein.jpg';

export const HERO_FEATURED_BOOKS: LandingBookItem[] = [
  {
    id: 'hero-meditations',
    title: 'Meditations',
    author: 'Marcus Aurelius',
    coverSrc: meditationsCover,
    badgeText: 'Telegram Bot',
    accentLabel: 'PDF • EPUB',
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
    coverSrc: waldenCover,
    badgeText: 'Philosophy',
    accentLabel: 'Via Telegram',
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
    coverSrc: timeMachineCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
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
    coverSrc: prophetCover,
    badgeText: 'Poetry',
    accentLabel: 'Via Telegram',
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
    coverSrc: prideCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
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
    coverSrc: republicCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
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
    coverSrc: crimeCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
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
    coverSrc: prophetCover,
    badgeText: 'Telegram Bot',
    accentLabel: 'PDF • EPUB',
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
    coverSrc: meditationsCover,
    badgeText: 'Telegram Bot',
    accentLabel: 'PDF • EPUB',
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
    coverSrc: waldenCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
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
    coverSrc: timeMachineCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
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
    coverSrc: artOfWarCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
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
    coverSrc: meditationsCover,
    badgeText: 'Summary + PDF/EPUB',
    accentLabel: 'Via Telegram',
    category: 'Philosophy',
    firstPublishYear: 180,
    workKey: '/works/OL30687578W',
    tagline: 'Private philosophical reflections on serenity and character.',
    description:
      'Read the concise summary, save Meditations to your bookshelf, and request a PDF or EPUB edition via Telegram.',
  },
  {
    id: 'grid-deep-work',
    title: 'Deep Work',
    author: 'Cal Newport',
    coverSrc: deepWorkCover,
    badgeText: 'Summary + PDF/EPUB',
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
    coverSrc: atomicHabitsCover,
    badgeText: 'Summary + Shelf',
    accentLabel: '7m Summary',
    category: 'Habits',
    firstPublishYear: 2018,
    workKey: '/works/OL17930368W',
    tagline: 'Tiny daily improvements that compound over years.',
    description:
      'Save Atomic Habits to your personal bookshelf and explore its key ideas right inside Liread.',
  },
  {
    id: 'grid-creative-act',
    title: 'The Creative Act',
    author: 'Rick Rubin',
    coverSrc: creativeActCover,
    badgeText: 'Summary + PDF/EPUB',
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
    coverSrc: siddharthaCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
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
    coverSrc: odysseyCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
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
    coverSrc: senecaCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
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
    coverSrc: artOfWarCover,
    badgeText: 'Telegram Bot',
    accentLabel: 'PDF • EPUB',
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
    coverSrc: prideCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
    category: 'Fiction',
    firstPublishYear: 1813,
    tagline: 'Beloved Regency classic ready for your bookshelf.',
    description:
      'Request PDF or EPUB via our Telegram librarian bot and save it to your personal bookshelf in Liread.',
  },
  {
    id: 'cls-crime',
    title: 'Crime & Punishment',
    author: 'Fyodor Dostoevsky',
    coverSrc: crimeCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
    category: 'Fiction',
    firstPublishYear: 1866,
    tagline: 'Russian literature at its most gripping and profound.',
    description:
      'Request any classic EPUB or PDF edition via Telegram and add it to your personal bookshelf in Liread.',
  },
  {
    id: 'cls-republic',
    title: 'The Republic',
    author: 'Plato',
    coverSrc: republicCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
    category: 'Philosophy',
    firstPublishYear: -375,
    tagline: 'Classical philosophy ready on desktop, phone, or off-grid.',
    description:
      'Socrates examines ethics, education, and truth with timeless Socratic clarity.',
  },
  {
    id: 'cls-frankenstein',
    title: 'Frankenstein',
    author: 'Mary Shelley',
    coverSrc: frankensteinCover,
    badgeText: 'PDF • EPUB',
    accentLabel: 'Telegram Bot',
    category: 'Fiction',
    firstPublishYear: 1818,
    workKey: '/works/OL450120W',
    tagline: 'A haunting meditation on ambition, creation, and empathy.',
    description:
      'Mary Shelley’s pioneering novel weaves Gothic atmosphere with enduring philosophical questions about responsibility and belonging.',
  },
];

export const READER_EXPERIENCE_CARDS: LandingExperienceCard[] = [
  {
    id: 'exp-discovery',
    ratingStars: 5,
    quote:
      'Search millions of titles by book name, author, or ISBN, browse 14+ curated genres, and read concise summaries with real Open Library ratings.',
    title: 'Effortless Book Discovery',
    subtitle: 'Millions of Titles',
    tag: 'Discover',
  },
  {
    id: 'exp-bookshelves',
    ratingStars: 5,
    quote:
      'Organize every book you care about across Want to Read, Currently Reading, and Finished shelves—synced cleanly to your personal account.',
    title: 'Personal Bookshelves',
    subtitle: 'Organized Reading Library',
    tag: 'Bookshelf',
  },
  {
    id: 'exp-telegram-bot',
    ratingStars: 5,
    quote:
      'Search and request any book—not only public-domain classics—to receive clean PDF or EPUB editions directly from our Telegram librarian bot.',
    title: 'Telegram Book Bot',
    subtitle: 'EPUB • PDF • Any Title',
    tag: 'All Books',
  },
];
