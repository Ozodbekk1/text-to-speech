import type { TtsEmotion } from '@/lib/api/api.types';

export interface EmotionChoice {
  id: TtsEmotion;
  label: string;
  hint: string;
}

export const EMOTION_OPTIONS: EmotionChoice[] = [
  {
    id: 'auto',
    label: 'Auto-Detect (Smart)',
    hint: 'Infers emotion & vocal reactions automatically from your script',
  },
  {
    id: 'neutral',
    label: 'Natural Studio',
    hint: 'Clean, balanced narration',
  },
  {
    id: 'laughing',
    label: 'Laughing / Joyful',
    hint: 'Natural chuckle & smiling tone ([laughter])',
  },
  {
    id: 'happy',
    label: 'Cheerful',
    hint: 'Warm, upbeat delivery',
  },
  {
    id: 'angry',
    label: 'Angry / Intense',
    hint: 'Sharp, assertive intensity ([dissatisfaction-hnn])',
  },
  {
    id: 'crying',
    label: 'Tearful / Crying',
    hint: 'Emotional sighing breath & subtle vocal tremor ([sigh])',
  },
  {
    id: 'sad',
    label: 'Sad / Melancholic',
    hint: 'Slow, reflective cadence ([sigh])',
  },
  {
    id: 'surprised',
    label: 'Surprised / Shocked',
    hint: 'Startled gasp & raised pitch ([surprise-ah])',
  },
  {
    id: 'excited',
    label: 'Excited / Energetic',
    hint: 'Animated enthusiasm ([surprise-wa])',
  },
  {
    id: 'whisper',
    label: 'Whisper',
    hint: 'Soft, intimate breathy whisper',
  },
  {
    id: 'curious',
    label: 'Curious / Questioning',
    hint: 'Inquisitive conversational inflection ([question-oh])',
  },
];

export interface BehaviorChip {
  tag: string;
  openTag: string;
  closeTag: string;
  label: string;
  title: string;
}

export const BEHAVIOR_CHIPS: BehaviorChip[] = [
  {
    tag: 'laugh',
    openTag: '[laugh]',
    closeTag: '[/laugh]',
    label: 'Laugh',
    title: 'Wrap selected words with [laugh]...[/laugh]',
  },
  {
    tag: 'whisper',
    openTag: '[whisper]',
    closeTag: '[/whisper]',
    label: 'Whisper',
    title: 'Wrap selected words with [whisper]...[/whisper]',
  },
  {
    tag: 'excited',
    openTag: '[excited]',
    closeTag: '[/excited]',
    label: 'Excited',
    title: 'Wrap selected words with [excited]...[/excited]',
  },
  {
    tag: 'angry',
    openTag: '[angry]',
    closeTag: '[/angry]',
    label: 'Angry',
    title: 'Wrap selected words with [angry]...[/angry]',
  },
  {
    tag: 'sad',
    openTag: '[sad]',
    closeTag: '[/sad]',
    label: 'Sad',
    title: 'Wrap selected words with [sad]...[/sad]',
  },
  {
    tag: 'surprised',
    openTag: '[surprised]',
    closeTag: '[/surprised]',
    label: 'Surprised',
    title: 'Wrap selected words with [surprised]...[/surprised]',
  },
  {
    tag: 'sigh',
    openTag: '[sigh]',
    closeTag: '[/sigh]',
    label: 'Sigh',
    title: 'Wrap selected words with [sigh]...[/sigh]',
  },
];

export interface ExpressiveSample {
  label: string;
  emotion: string;
  language: string;
  text: string;
}

export const EXPRESSIVE_SAMPLES: ExpressiveSample[] = [
  {
    label: 'Laughing (UZ)',
    emotion: 'laughing',
    language: 'uz',
    text: 'Xaxaxa! Rostdan ham shunday dedimi? Bu eshitgan eng kulgili hazilim bo‘ldi!',
  },
  {
    label: 'Angry (UZ)',
    emotion: 'angry',
    language: 'uz',
    text: 'Nega yana aldading?! Asabimga tegishni bas qil, bunga boshqa chidab bo‘lmaydi!',
  },
  {
    label: 'Tearful (UZ)',
    emotion: 'crying',
    language: 'uz',
    text: 'Yuragim ezilib yig‘layapman... Iltimos, kechir meni, sensiz juda yolg‘iz qoldim...',
  },
  {
    label: 'Surprised (EN)',
    emotion: 'surprised',
    language: 'en-us',
    text: 'Unbelievable?! No way you actually pulled that off in a single night! Congratulations, that is incredible!',
  },
];

const CLIENT_PATTERNS: Array<{ emotion: Exclude<TtsEmotion, 'auto'>; re: RegExp }> = [
  {
    emotion: 'crying',
    re: /\[(?:cry|crying|sob|yig'i|плач)\]|yig'la|yigla|ko'z\s*yosh|yuragim\s+ezil|kechir\s+meni|crying|sobbing|heartbroken|плачу|рыда|слез|слёз|[😭😢💔]/i,
  },
  {
    emotion: 'laughing',
    re: /\[(?:laughter|laugh|kulgi|смех)\]|(?:(?:ha|he|xa|xe|ха|хе)-?){2,}|kulgili|kuldi|kulib|hazil|hilarious|laughing|giggle|смешно|смеюсь|kahkaha|[😂🤣😆]/i,
  },
  {
    emotion: 'angry',
    re: /\[(?:dissatisfaction-hnn|angry|jahl|злость)\]|jahl|g'azab|asab|bas\s+qil|to'xtat|chidab\s+bo'lmaydi|aldading|furious|outrageous|unacceptable|shut\s+up|how\s+dare|sick\s+of|злой|бесит|ненавиж|хватит|[😡🤬😠]/i,
  },
  {
    emotion: 'whisper',
    re: /\[whisper\]|pichirla|sekin\s+gapir|hech\s+kim\s+eshitmasin|whisper|quietly|secretly|шепотом|шёпотом|тише|[🤫]/i,
  },
  {
    emotion: 'surprised',
    re: /\[(?:surprise-ah|surprise-oh|gasp|hayrat)\]|nahotki|rostanmi|rostdanmi|ishonmayman|unbelievable|no\s+way|shocked|неужели|ничего\s+себе|\?!|!\?|[😱😲🤯]/i,
  },
  {
    emotion: 'excited',
    re: /\[(?:surprise-wa|wow)\]|qoyil|ajoyib|tabriklay|g'alaba|amazing|incredible|congratulations|awesome|потрясающе|поздравля|ура+|!!+|[🎉🥳🤩🔥]/i,
  },
  {
    emotion: 'sad',
    re: /\[sigh\]|afsus|xafa|g'amgin|charchadim|yolg'iz|unfortunately|sadly|exhausted|lonely|грустно|печально|к\s+сожалению|устал|\.\.\.\s*$|[😔😞🥺]/i,
  },
  {
    emotion: 'happy',
    re: /xursand|baxtli|rahmat\s+katta|xush\s+kelibsiz|delighted|wonderful|thank\s+you\s+so\s+much|счастлив|замечательно|[😊😄🙂]/i,
  },
];

export function previewDetectedEmotion(
  text: string,
  selectedEmotion: TtsEmotion,
  autoEmotion: boolean,
): { emotion: Exclude<TtsEmotion, 'auto'>; isAuto: boolean } {
  if (selectedEmotion !== 'auto') {
    return { emotion: selectedEmotion, isAuto: false };
  }
  if (!autoEmotion || !text.trim()) {
    return { emotion: 'neutral', isAuto: false };
  }
  for (const item of CLIENT_PATTERNS) {
    if (item.re.test(text)) {
      return { emotion: item.emotion, isAuto: true };
    }
  }
  if (text.trim().endsWith('?')) {
    return { emotion: 'curious', isAuto: true };
  }
  return { emotion: 'neutral', isAuto: false };
}
