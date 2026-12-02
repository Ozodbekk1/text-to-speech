import { BadRequestException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { SfxService } from './sfx.service';

describe('SfxService', () => {
  let dbService: DatabaseService;
  let sfxService: SfxService;

  beforeEach(() => {
    process.env.SKIP_SFX_WORKER = 'true';
    dbService = new DatabaseService();
    dbService.init(':memory:');
    sfxService = new SfxService(dbService);
    sfxService.onModuleInit();
  });

  afterEach(() => {
    sfxService.onModuleDestroy();
    dbService.onModuleDestroy();
  });

  it('reports both AudioLDM-S-Full-v2 and Stable Audio Open Small in health metadata', () => {
    const status = sfxService.getStatus();
    expect(status.models.map((m) => m.id)).toEqual([
      'audioldm',
      'stable_audio',
    ]);
    const audioldm = status.models.find((m) => m.id === 'audioldm');
    expect(audioldm?.repoId).toBe('cvssp/audioldm-s-full-v2');
    const stable = status.models.find((m) => m.id === 'stable_audio');
    expect(stable?.repoId).toBe('stabilityai/stable-audio-open-small');
    expect(stable?.gated).toBe(true);
  });

  it('calculates duration-proportional token costs per engine', () => {
    expect(sfxService.calculateTokenCost('audioldm', 5)).toBe(225);
    expect(sfxService.calculateTokenCost('stable_audio', 6)).toBe(360);
  });

  it('returns curated sound and music presets', () => {
    const { presets } = sfxService.getPresets();
    expect(presets.length).toBeGreaterThanOrEqual(8);
  });

  it('rejects malformed Hugging Face tokens in downloadModel', async () => {
    await expect(
      sfxService.downloadModel({
        model: 'stable_audio',
        hfToken: 'invalid_token_value',
        isAdmin: false,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
