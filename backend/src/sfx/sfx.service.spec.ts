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

  it('reports Voiceone FX (AudioLDM-S-Full-v2) in health metadata', () => {
    const status = sfxService.getStatus();
    expect(status.models.map((m) => m.id)).toEqual(['audioldm']);
    const audioldm = status.models.find((m) => m.id === 'audioldm');
    expect(audioldm?.repoId).toBe('cvssp/audioldm-s-full-v2');
    expect(audioldm?.gated).toBe(false);
  });

  it('calculates duration-proportional token costs', () => {
    expect(sfxService.calculateTokenCost('audioldm', 5)).toBe(225);
    expect(sfxService.calculateTokenCost('audioldm', 2)).toBe(120);
  });

  it('returns curated sound effects presets', () => {
    const { presets } = sfxService.getPresets();
    expect(presets.length).toBeGreaterThanOrEqual(6);
    expect(presets.every((p) => p.recommendedEngine === 'audioldm')).toBe(true);
  });
});
