import { apiRequest, type ApiResponseMeta } from './client';
import type {
  GenerateSfxRequest,
  GenerateSfxResponse,
  SfxHealth,
  SfxPreset,
} from './api.types';

export const sfxApi = {
  async getHealth(): Promise<SfxHealth> {
    const { data } = await apiRequest<SfxHealth>('/api/proxy/sfx/health');
    return {
      ready: Boolean(data.ready),
      workerRunning: Boolean(data.workerRunning),
      device: data.device ?? 'cpu',
      engines: Array.isArray(data.engines) ? data.engines : [],
      models: Array.isArray(data.models) ? data.models : [],
      hfTokenConfigured: Boolean(data.hfTokenConfigured),
      downloadingModel: data.downloadingModel ?? null,
    };
  },

  async getPresets(): Promise<SfxPreset[]> {
    const { data } = await apiRequest<{ presets: SfxPreset[] }>(
      '/api/proxy/sfx/presets',
    );
    return data.presets ?? [];
  },

  async generate(
    payload: GenerateSfxRequest,
  ): Promise<{ result: GenerateSfxResponse; meta: ApiResponseMeta }> {
    const cleanPayload: Record<string, unknown> = { prompt: payload.prompt };
    const optionalKeys: Array<keyof GenerateSfxRequest> = [
      'engine',
      'durationSec',
      'steps',
      'guidanceScale',
      'negativePrompt',
      'seed',
      'speedMode',
      'filename',
    ];
    for (const key of optionalKeys) {
      const val = payload[key];
      if (val !== undefined && val !== null && val !== '') {
        cleanPayload[key] = val;
      }
    }

    const { data, meta } = await apiRequest<GenerateSfxResponse>(
      '/api/proxy/sfx',
      {
        method: 'POST',
        body: JSON.stringify(cleanPayload),
      },
    );
    return { result: data, meta };
  },

  async downloadModel(payload: {
    model: 'audioldm' | 'stable_audio' | 'all';
    hfToken?: string;
    saveToken?: boolean;
  }): Promise<{ message: string; status: SfxHealth }> {
    const { data } = await apiRequest<{ message: string; status: SfxHealth }>(
      '/api/proxy/sfx/models/download',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    return data;
  },
};
