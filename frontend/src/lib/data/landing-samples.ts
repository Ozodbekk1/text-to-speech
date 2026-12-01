import { MODEL_LABELS } from '@/lib/utils/format';

export interface LandingVoiceSample {
  id: string;
  language: string;
  languageCode: string;
  category: string;
  title: string;
  persona: string;
  engineKey: 'kokoro' | 'omnivoice';
  modelLabel: string;
  src: string;
  filename: string;
  script: string;
}

export const LANDING_VOICE_SAMPLES: LandingVoiceSample[] = [
  {
    id: 'en-us-storyteller',
    language: 'English (US)',
    languageCode: 'EN-US',
    category: 'Storytelling',
    title: 'Cinematic Brand Storytelling',
    persona: 'Heart · Warm Female Narrator',
    engineKey: 'kokoro',
    modelLabel: MODEL_LABELS.kokoro,
    src: '/samples/en-us-storyteller.wav',
    filename: 'voiceone-en-us-storyteller.wav',
    script:
      'Close your eyes and picture a story told with warmth, rhythm, and human depth. With Voiceone, every sentence breathes naturally, turning your words into studio-grade audio in seconds.',
  },
  {
    id: 'uz-studio-welcome',
    language: 'Uzbek',
    languageCode: 'UZ',
    category: 'Studio Welcome',
    title: 'Uzbek AI Studio Narration',
    persona: 'Malika · Expressive Female',
    engineKey: 'omnivoice',
    modelLabel: MODEL_LABELS.omnivoice,
    src: '/samples/uz-studio-welcome.wav',
    filename: 'voiceone-uz-studio-welcome.wav',
    script:
      "Assalomu alaykum! Voiceone sun'iy intellekt ovoz studiyasiga xush kelibsiz. Endi istalgan matningizni tabiiy, tiniq va ta'sirchan ovozga bir necha soniyada aylantirishingiz mumkin.",
  },
  {
    id: 'ru-documentary',
    language: 'Russian',
    languageCode: 'RU',
    category: 'Documentary',
    title: 'Documentary & Audiobook',
    persona: 'Dmitry · Deep Male Narrator',
    engineKey: 'omnivoice',
    modelLabel: MODEL_LABELS.omnivoice,
    src: '/samples/ru-documentary.wav',
    filename: 'voiceone-ru-documentary.wav',
    script:
      'Добро пожаловать в Voiceone. Современный синтез речи нового поколения передаёт каждую интонацию, паузу и оттенок живого человеческого голоса с кристальной студийной чистотой.',
  },
  {
    id: 'en-gb-broadcast',
    language: 'English (UK)',
    languageCode: 'EN-GB',
    category: 'Broadcast',
    title: 'British Executive Broadcast',
    persona: 'George · Refined British Male',
    engineKey: 'kokoro',
    modelLabel: MODEL_LABELS.kokoro,
    src: '/samples/en-gb-broadcast.wav',
    filename: 'voiceone-en-gb-broadcast.wav',
    script:
      'Precision matters whenever your voice represents your brand. From global product keynotes to intimate podcasts, Voiceone delivers broadcast clarity and unmistakable presence on demand.',
  },
  {
    id: 'fr-editorial',
    language: 'French',
    languageCode: 'FR',
    category: 'Editorial',
    title: 'French Editorial & Media',
    persona: 'Siwis · Crisp French Female',
    engineKey: 'kokoro',
    modelLabel: MODEL_LABELS.kokoro,
    src: '/samples/fr-editorial.wav',
    filename: 'voiceone-fr-editorial.wav',
    script:
      'Bienvenue sur Voiceone. Donnez vie à vos récits, vos podcasts et vos applications grâce à une synthèse vocale naturelle, fluide et chaleureuse, prête en un instant.',
  },
  {
    id: 'es-podcast',
    language: 'Spanish',
    languageCode: 'ES',
    category: 'Podcast',
    title: 'Spanish Podcast & Media',
    persona: 'Dora · Expressive Spanish Female',
    engineKey: 'kokoro',
    modelLabel: MODEL_LABELS.kokoro,
    src: '/samples/es-podcast.wav',
    filename: 'voiceone-es-podcast.wav',
    script:
      '¡Hola y bienvenidos a Voiceone! Transforma tus ideas en voces expresivas, naturales y llenas de emoción, listas para podcasts, videos y aplicaciones en cuestión de segundos.',
  },
];
