import { apiRequest, type ApiResponseMeta } from './client';
import type {
  BehaviorTagOption,
  EmotionOption,
  Language,
  SynthesizeRequest,
  SynthesizeResponse,
  TtsHealth,
  TtsHistoryItem,
  Voice,
} from './api.types';

export const ttsApi = {
  async getHealth(): Promise<TtsHealth> {
    const { data } = await apiRequest<TtsHealth>('/api/proxy/tts/health');
    return {
      ready: Boolean(data.ready),
      device: data.device ?? 'unknown',
      engines: Array.isArray(data.engines) ? data.engines : [],
      voicesCount: Number(data.voicesCount ?? 0),
    };
  },

  async getVoices(): Promise<Voice[]> {
    const { data } = await apiRequest<{ voices: Voice[] }>(
      '/api/proxy/tts/voices',
    );
    return data.voices ?? [];
  },

  async getLanguages(): Promise<Language[]> {
    const { data } = await apiRequest<{ languages: Language[] }>(
      '/api/proxy/tts/languages',
    );
    return data.languages ?? [];
  },

  async getEmotions(): Promise<{
    emotions: EmotionOption[];
    behaviorTags: BehaviorTagOption[];
  }> {
    const { data } = await apiRequest<{
      emotions: EmotionOption[];
      behaviorTags: BehaviorTagOption[];
    }>('/api/proxy/tts/emotions');
    return {
      emotions: data.emotions ?? [],
      behaviorTags: data.behaviorTags ?? [],
    };
  },

  async synthesize(
    payload: SynthesizeRequest,
  ): Promise<{ result: SynthesizeResponse; meta: ApiResponseMeta }> {
    // Strip undefined / empty optional fields so we only send relevant supported fields
    const cleanPayload: Record<string, unknown> = { text: payload.text };
    const optionalKeys: Array<keyof SynthesizeRequest> = [
      'engine',
      'language',
      'voice',
      'speed',
      'gender',
      'age',
      'pitch',
      'style',
      'accent',
      'instruct',
      'emotion',
      'autoEmotion',
      'emotionIntensity',
      'refAudioBase64',
      'refText',
      'filename',
      'isPreview',
      'speedMode',
      'source',
    ];
    for (const key of optionalKeys) {
      const val = payload[key];
      if (val !== undefined && val !== null && val !== '') {
        cleanPayload[key] = val;
      }
    }

    const { data, meta } = await apiRequest<SynthesizeResponse>(
      '/api/proxy/tts',
      {
        method: 'POST',
        body: JSON.stringify(cleanPayload),
      },
    );
    return { result: data, meta };
  },

  async getHistory(limit = 50): Promise<TtsHistoryItem[]> {
    const { data } = await apiRequest<{ history: TtsHistoryItem[] }>(
      `/api/proxy/tts/history?limit=${encodeURIComponent(String(limit))}`,
    );
    return data.history ?? [];
  },

  async deleteHistory(id: string): Promise<{ message: string; id: string }> {
    const { data } = await apiRequest<{ message: string; id: string }>(
      `/api/proxy/tts/history/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    return data;
  },
};
