import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ChildProcessWithoutNullStreams, spawn } from 'child_process';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';
import type { AuthenticatedContext } from '../auth/auth.service';
import { DatabaseService } from '../database/database.service';
import type { SpeedMode } from '../tts/tts.service';

export type SfxEngine = 'audioldm' | 'stable_audio';

export interface SfxModelInfo {
  id: SfxEngine;
  name: string;
  repoId: string;
  installed: boolean;
  gated: boolean;
  sampleRate: number;
  channels: number;
  minDurationSec: number;
  maxDurationSec: number;
  defaultDurationSec: number;
  description: string;
}

export interface GenerateSfxOptions {
  engine?: SfxEngine;
  durationSec?: number;
  steps?: number;
  guidanceScale?: number;
  negativePrompt?: string;
  seed?: number;
  speedMode?: SpeedMode;
  filename?: string;
}

export interface GenerateSfxResult {
  id: string;
  engine: SfxEngine;
  filename: string;
  filePath: string;
  sampleRate: number;
  durationSec: number;
  audioUrl: string;
  tokensUsed: number;
  charsUsed: number;
  remainingChars: number;
  generationMs: number;
  speedMode: SpeedMode;
  speedLabel: string;
  enhancedPrompt?: string | null;
}

interface PendingSfxRequest {
  resolve: (value: any) => void;
  reject: (reason?: unknown) => void;
}

interface QueuedSfxJob {
  id: string;
  priority: number;
  enqueuedAt: number;
  payloadJson: string;
  resolve: (value: any) => void;
  reject: (reason?: unknown) => void;
}

@Injectable()
export class SfxService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SfxService.name);
  private readonly backendRoot: string;
  private readonly audioDir: string;
  private readonly workerScript: string;
  private readonly downloadScript: string;
  private readonly pythonBin: string;

  private worker: ChildProcessWithoutNullStreams | null = null;
  private readyPromise: Promise<void> | null = null;
  private isReady = false;
  private device = 'cpu';
  private availableEngines: SfxEngine[] = [];
  private models: SfxModelInfo[] = [];
  private downloadingModel: string | null = null;
  private readonly pending = new Map<string, PendingSfxRequest>();
  private readonly jobQueue: QueuedSfxJob[] = [];
  private activeJobId: string | null = null;

  constructor(private readonly dbService: DatabaseService) {
    const cwd = process.cwd();
    this.backendRoot = fs.existsSync(path.join(cwd, 'python', 'sfx_worker.py'))
      ? cwd
      : path.join(cwd, 'backend');

    this.audioDir = process.env.AUDIO_DIR
      ? path.resolve(process.env.AUDIO_DIR)
      : path.resolve(this.backendRoot, '..', 'audio');

    this.workerScript = path.join(this.backendRoot, 'python', 'sfx_worker.py');
    this.downloadScript = path.join(
      this.backendRoot,
      'python',
      'download_models.py',
    );

    const audioVenvPython =
      process.platform === 'win32'
        ? path.join(this.backendRoot, '.venv-audio', 'Scripts', 'python.exe')
        : path.join(this.backendRoot, '.venv-audio', 'bin', 'python');
    const mainVenvPython =
      process.platform === 'win32'
        ? path.join(this.backendRoot, '.venv', 'Scripts', 'python.exe')
        : path.join(this.backendRoot, '.venv', 'bin', 'python');

    this.pythonBin = fs.existsSync(audioVenvPython)
      ? audioVenvPython
      : fs.existsSync(mainVenvPython)
        ? mainVenvPython
        : process.platform === 'win32'
          ? 'python'
          : 'python3';
  }

  onModuleInit() {
    fs.mkdirSync(this.audioDir, { recursive: true });
    this.refreshDiskModelSnapshot();
    if (
      process.env.SKIP_TTS_WORKER === 'true' ||
      process.env.SKIP_SFX_WORKER === 'true' ||
      process.env.NODE_ENV === 'test'
    ) {
      return;
    }
    this.ensureWorkerStarted().catch((err) => {
      this.logger.warn(
        `SFX worker background startup deferred: ${err?.message ?? err}`,
      );
    });
  }

  onModuleDestroy() {
    if (this.worker && !this.worker.killed) {
      this.worker.kill('SIGTERM');
    }
  }

  private hasHfTokenConfigured(): boolean {
    if (process.env.HF_TOKEN?.trim() || process.env.HUGGING_FACE_HUB_TOKEN?.trim()) {
      return true;
    }
    const envPath = path.join(this.backendRoot, '.env');
    if (!fs.existsSync(envPath)) return false;
    const raw = fs.readFileSync(envPath, 'utf-8');
    return raw.split(/\r?\n/).some((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) {
        return false;
      }
      const [k, v] = trimmed.split('=', 2);
      return (
        (k.trim() === 'HF_TOKEN' || k.trim() === 'HUGGING_FACE_HUB_TOKEN') &&
        Boolean(v.trim())
      );
    });
  }

  private refreshDiskModelSnapshot() {
    const audioldmDir = path.join(
      this.backendRoot,
      'models',
      'audioldm-s-full-v2',
    );
    const audioldmReady = fs.existsSync(
      path.join(audioldmDir, 'model_index.json'),
    );

    const stableDir = path.join(
      this.backendRoot,
      'models',
      'stable-audio-open-small',
    );
    const stableReady =
      fs.existsSync(path.join(stableDir, 'model_config.json')) &&
      (fs.existsSync(path.join(stableDir, 'model.safetensors')) ||
        fs.existsSync(path.join(stableDir, 'model.ckpt')));

    this.availableEngines = [
      ...(audioldmReady ? (['audioldm'] as const) : []),
      ...(stableReady ? (['stable_audio'] as const) : []),
    ];

    this.models = [
      {
        id: 'audioldm',
        name: 'AudioLDM-S-Full-v2',
        repoId: 'cvssp/audioldm-s-full-v2',
        installed: audioldmReady,
        gated: false,
        sampleRate: 16000,
        channels: 1,
        minDurationSec: 2.0,
        maxDurationSec: 15.0,
        defaultDurationSec: 5.0,
        description:
          'Realistic sound effects, foley, nature ambience, footsteps, weather, and musical textures.',
      },
      {
        id: 'stable_audio',
        name: 'Stable Audio Open Small',
        repoId: 'stabilityai/stable-audio-open-small',
        installed: stableReady,
        gated: true,
        sampleRate: 44100,
        channels: 2,
        minDurationSec: 1.0,
        maxDurationSec: 11.0,
        defaultDurationSec: 6.0,
        description:
          '44.1 kHz stereo musical loops, drum beats, synths, instruments, and crisp studio SFX (up to 11s).',
      },
    ];
  }

  getStatus() {
    this.refreshDiskModelSnapshot();
    return {
      ready: this.isReady || this.availableEngines.length > 0,
      workerRunning: this.isReady,
      device: this.device,
      engines: this.availableEngines,
      models: this.models,
      hfTokenConfigured: this.hasHfTokenConfigured(),
      downloadingModel: this.downloadingModel,
    };
  }

  getPresets() {
    return {
      presets: [
        {
          id: 'rain_thunder',
          category: 'Nature & Ambience',
          title: 'Rain & Distant Thunder',
          prompt:
            'Gentle rain falling on forest leaves with soft distant thunder rumble, high quality ambient recording',
          recommendedEngine: 'audioldm' as SfxEngine,
          durationSec: 6,
        },
        {
          id: 'campfire_night',
          category: 'Nature & Ambience',
          title: 'Crackling Campfire',
          prompt:
            'Warm crackling wood campfire at night with subtle cricket chirps in the background',
          recommendedEngine: 'audioldm' as SfxEngine,
          durationSec: 6,
        },
        {
          id: 'ocean_waves',
          category: 'Nature & Ambience',
          title: 'Ocean Waves on Shore',
          prompt:
            'Calm ocean waves gently rolling and crashing onto a sandy beach, peaceful coastal atmosphere',
          recommendedEngine: 'audioldm' as SfxEngine,
          durationSec: 7,
        },
        {
          id: 'cinematic_impact',
          category: 'Cinematic & Foley',
          title: 'Cinematic Trailer Braam',
          prompt:
            'Deep cinematic sub-bass impact boom with dramatic orchestral brass reverb tail',
          recommendedEngine: 'audioldm' as SfxEngine,
          durationSec: 5,
        },
        {
          id: 'footsteps_gravel',
          category: 'Cinematic & Foley',
          title: 'Footsteps on Gravel',
          prompt:
            'Clear foley footsteps walking steadily on crunchy gravel path, close microphone',
          recommendedEngine: 'audioldm' as SfxEngine,
          durationSec: 5,
        },
        {
          id: 'keyboard_typing',
          category: 'UI & Everyday',
          title: 'Mechanical Keyboard',
          prompt:
            'Crisp tactile mechanical keyboard typing clicks in a quiet studio room',
          recommendedEngine: 'audioldm' as SfxEngine,
          durationSec: 4,
        },
        {
          id: 'lofi_piano',
          category: 'Music & Loops',
          title: 'Warm Lo-Fi Piano Loop',
          prompt:
            '90 BPM warm chill lo-fi Rhodes electric piano chord progression with soft vinyl texture',
          recommendedEngine: 'stable_audio' as SfxEngine,
          durationSec: 8,
        },
        {
          id: 'tech_house_drums',
          category: 'Music & Loops',
          title: '128 BPM Tech House Beat',
          prompt:
            '128 BPM punchy tech house drum loop with crisp hi-hats and tight kick, stereo',
          recommendedEngine: 'stable_audio' as SfxEngine,
          durationSec: 8,
        },
        {
          id: 'acoustic_guitar',
          category: 'Music & Loops',
          title: 'Acoustic Guitar Melody',
          prompt:
            'Warm fingerstyle acoustic guitar melody, intimate studio recording, clean reverb',
          recommendedEngine: 'audioldm' as SfxEngine,
          durationSec: 7,
        },
      ],
    };
  }

  calculateTokenCost(engine: SfxEngine, durationSec: number): number {
    const clamped = Math.max(1, Math.min(15, durationSec));
    if (engine === 'stable_audio') {
      return Math.max(160, Math.round(clamped * 60));
    }
    return Math.max(120, Math.round(clamped * 45));
  }

  private resolveSpeedProfile(
    planId: string,
    requested?: SpeedMode,
  ): { mode: SpeedMode; priority: number; label: string } {
    const normalizedPlan = planId.toLowerCase();
    const maxTier: SpeedMode =
      normalizedPlan === 'business'
        ? 'turbo'
        : normalizedPlan === 'pro'
          ? 'fast'
          : 'standard';

    const rank: Record<SpeedMode, number> = {
      standard: 0,
      fast: 1,
      turbo: 2,
    };
    const desired = requested ?? maxTier;
    const mode: SpeedMode =
      rank[desired] <= rank[maxTier] ? desired : maxTier;

    if (mode === 'turbo') {
      return { mode: 'turbo', priority: 0, label: '3x Ultra Turbo' };
    }
    if (mode === 'fast') {
      return { mode: 'fast', priority: 1, label: '2x Priority Fast' };
    }
    return { mode: 'standard', priority: 2, label: 'Standard Speed' };
  }

  async generateForUser(
    auth: AuthenticatedContext,
    prompt: string,
    options: GenerateSfxOptions = {},
  ): Promise<GenerateSfxResult> {
    const trimmed = prompt.trim();
    if (!trimmed) {
      throw new BadRequestException('Prompt must not be empty.');
    }
    if (trimmed.length > 500) {
      throw new BadRequestException(
        'SFX prompt must not exceed 500 characters.',
      );
    }

    this.refreshDiskModelSnapshot();
    const engine: SfxEngine = options.engine ?? 'audioldm';
    const modelMeta = this.models.find((m) => m.id === engine);
    if (!modelMeta) {
      throw new BadRequestException(`Unknown SFX model "${engine}".`);
    }
    if (!modelMeta.installed) {
      throw new BadRequestException(
        engine === 'stable_audio'
          ? 'Stable Audio Open Small is not downloaded yet. Connect your Hugging Face token (HF_TOKEN) in Sound Studio to download it.'
          : 'AudioLDM-S-Full-v2 is not downloaded yet.',
      );
    }

    const durationSec = Math.max(
      modelMeta.minDurationSec,
      Math.min(
        modelMeta.maxDurationSec,
        Number(options.durationSec ?? modelMeta.defaultDurationSec),
      ),
    );
    const tokenCost = this.calculateTokenCost(engine, durationSec);

    if (auth.user.chars_used + tokenCost > auth.plan.monthly_char_limit) {
      throw new HttpException(
        {
          statusCode: HttpStatus.PAYMENT_REQUIRED,
          error: 'Monthly token quota exceeded',
          message: `This sound generation requires ${tokenCost} tokens, exceeding your remaining balance (${Math.max(0, auth.plan.monthly_char_limit - auth.user.chars_used)}/${auth.plan.monthly_char_limit} tokens on ${auth.plan.name} plan).`,
          tokensRequired: tokenCost,
          charsUsed: auth.user.chars_used,
          monthlyCharLimit: auth.plan.monthly_char_limit,
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const speedProfile = this.resolveSpeedProfile(
      auth.plan.id,
      options.speedMode,
    );

    const filename = this.buildSafeFilename(options.filename);
    const outputPath = path.join(this.audioDir, filename);

    const workerRes = await this.runWorkerJob(
      {
        action: 'generate',
        prompt: trimmed,
        outputPath,
        engine,
        durationSec,
        steps: options.steps,
        guidanceScale: options.guidanceScale,
        negativePrompt: options.negativePrompt,
        seed: options.seed,
        speedMode: speedProfile.mode,
      },
      speedProfile.priority,
    );

    const generationId = randomUUID();
    const createdAt = new Date().toISOString();
    const db = this.dbService.connection;
    let remainingChars = 0;

    db.exec('BEGIN IMMEDIATE');
    try {
      const fresh = db
        .prepare('SELECT chars_used FROM users WHERE id = ?')
        .get(auth.user.id) as { chars_used: number } | undefined;

      const currentUsed = fresh?.chars_used ?? auth.user.chars_used;
      if (currentUsed + tokenCost > auth.plan.monthly_char_limit) {
        db.exec('ROLLBACK');
        if (fs.existsSync(outputPath)) {
          fs.unlinkSync(outputPath);
        }
        throw new HttpException(
          {
            statusCode: HttpStatus.PAYMENT_REQUIRED,
            error: 'Monthly token quota exceeded',
            message: `Monthly token quota exceeded (${currentUsed}/${auth.plan.monthly_char_limit} tokens used on ${auth.plan.name} plan).`,
          },
          HttpStatus.PAYMENT_REQUIRED,
        );
      }

      db.prepare(
        'UPDATE users SET chars_used = chars_used + ?, requests_used = requests_used + 1 WHERE id = ?',
      ).run(tokenCost, auth.user.id);

      db.prepare(
        `INSERT INTO tts_generations (
          id, user_id, api_key_id, text_preview, char_count, tokens_used,
          voice, language, speed, emotion, filename, sample_rate, source, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        generationId,
        auth.user.id,
        auth.apiKeyId,
        trimmed.slice(0, 140),
        trimmed.length,
        tokenCost,
        modelMeta.name,
        'sfx',
        1.0,
        engine,
        filename,
        workerRes.sampleRate,
        'sound_fx',
        createdAt,
      );

      remainingChars = Math.max(
        0,
        auth.plan.monthly_char_limit - (currentUsed + tokenCost),
      );
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // already rolled back
      }
      throw err;
    }

    return {
      id: generationId,
      engine,
      filename,
      filePath: outputPath,
      sampleRate: workerRes.sampleRate,
      durationSec,
      audioUrl: `/tts/audio/${encodeURIComponent(filename)}`,
      tokensUsed: tokenCost,
      charsUsed: tokenCost,
      remainingChars,
      generationMs: workerRes.generationMs,
      speedMode: speedProfile.mode,
      speedLabel: speedProfile.label,
      enhancedPrompt: workerRes.enhancedPrompt ?? null,
    };
  }

  async downloadModel(params: {
    model: 'audioldm' | 'stable_audio' | 'all';
    hfToken?: string;
    saveToken?: boolean;
    isAdmin: boolean;
  }) {
    if (this.downloadingModel) {
      throw new BadRequestException(
        `Another model download (${this.downloadingModel}) is currently in progress.`,
      );
    }

    const cleanedToken = params.hfToken?.trim();
    if (cleanedToken && !/^hf_[A-Za-z0-9]{10,160}$/.test(cleanedToken)) {
      throw new BadRequestException(
        'Invalid Hugging Face token format. Expected a token starting with "hf_".',
      );
    }

    if (cleanedToken && params.saveToken && params.isAdmin) {
      this.persistHfTokenToEnv(cleanedToken);
    }

    const cliModelArg =
      params.model === 'stable_audio'
        ? 'stable-audio'
        : params.model === 'audioldm'
          ? 'audioldm'
          : 'all';

    this.downloadingModel = params.model;
    try {
      const args = [this.downloadScript, '--model', cliModelArg, '--json'];
      if (cleanedToken) {
        args.push('--token', cleanedToken);
      }

      const rawOut = await new Promise<string>((resolve, reject) => {
        const child = spawn(this.pythonBin, args, {
          cwd: this.backendRoot,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', (chunk: Buffer) => {
          stdout += chunk.toString();
        });
        child.stderr.on('data', (chunk: Buffer) => {
          const txt = chunk.toString().trim();
          stderr += txt + '\n';
          if (txt) {
            this.logger.log(`[download_models] ${txt}`);
          }
        });
        child.on('error', reject);
        child.on('close', () => {
          if (stdout.trim()) {
            resolve(stdout.trim());
          } else {
            reject(
              new InternalServerErrorException(
                stderr.trim() || 'Model download failed.',
              ),
            );
          }
        });
      });

      const lastLine = rawOut.split(/\r?\n/).pop() ?? '{}';
      const parsed = JSON.parse(lastLine) as {
        results?: Array<{
          model: string;
          repoId: string;
          ok: boolean;
          gated?: boolean;
          error?: string;
        }>;
      };
      const results = parsed.results ?? [];
      const failed = results.find((r) => !r.ok);
      if (failed) {
        throw new BadRequestException(
          failed.error || `Failed to download ${failed.repoId}.`,
        );
      }

      this.refreshDiskModelSnapshot();
      if (this.isReady && this.worker && !this.worker.killed) {
        await this.runWorkerJob({ action: 'status' }, 0).catch(() => null);
      }

      return {
        message: 'Model downloaded and ready for generation.',
        results,
        status: this.getStatus(),
      };
    } finally {
      this.downloadingModel = null;
    }
  }

  private persistHfTokenToEnv(token: string) {
    const envPath = path.join(this.backendRoot, '.env');
    let lines: string[] = [];
    if (fs.existsSync(envPath)) {
      lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
    }
    let replaced = false;
    const updated = lines.map((line) => {
      if (/^\s*HF_TOKEN\s*=/.test(line)) {
        replaced = true;
        return `HF_TOKEN=${token}`;
      }
      return line;
    });
    if (!replaced) {
      updated.push(`HF_TOKEN=${token}`);
    }
    fs.writeFileSync(envPath, updated.join('\n'), 'utf-8');
    process.env.HF_TOKEN = token;
  }

  private buildSafeFilename(requested?: string): string {
    if (requested && requested.trim()) {
      const base = path
        .basename(requested.trim())
        .replace(/[^a-zA-Z0-9._-]/g, '_');
      return base.toLowerCase().endsWith('.wav') ? base : `${base}.wav`;
    }
    return `sfx_${Date.now()}_${randomUUID().slice(0, 8)}.wav`;
  }

  private dispatchNextJob() {
    if (this.activeJobId || this.jobQueue.length === 0) return;
    if (!this.worker || this.worker.killed) return;

    this.jobQueue.sort((a, b) =>
      a.priority !== b.priority
        ? a.priority - b.priority
        : a.enqueuedAt - b.enqueuedAt,
    );
    const next = this.jobQueue.shift()!;
    this.activeJobId = next.id;
    this.pending.set(next.id, {
      resolve: next.resolve,
      reject: next.reject,
    });
    this.worker.stdin.write(`${next.payloadJson}\n`);
  }

  private async runWorkerJob(
    payload: Record<string, unknown>,
    priority = 2,
  ): Promise<{
    sampleRate: number;
    generationMs: number;
    enhancedPrompt?: string | null;
  }> {
    await this.ensureWorkerStarted();
    if (!this.worker || this.worker.killed) {
      throw new InternalServerErrorException('SFX worker is not running');
    }

    const id = randomUUID();
    const startedAt = Date.now();
    return new Promise((resolve, reject) => {
      const payloadJson = JSON.stringify({ id, ...payload });
      this.jobQueue.push({
        id,
        priority,
        enqueuedAt: startedAt,
        payloadJson,
        resolve,
        reject,
      });
      this.dispatchNextJob();
    });
  }

  private ensureWorkerStarted(): Promise<void> {
    if (this.readyPromise) {
      return this.readyPromise;
    }

    this.readyPromise = new Promise<void>((resolveReady, rejectReady) => {
      this.logger.log(
        `Starting Python SFX worker (${this.pythonBin} ${this.workerScript})`,
      );

      const child = spawn(this.pythonBin, [this.workerScript], {
        cwd: this.backendRoot,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      this.worker = child;

      const rl = readline.createInterface({ input: child.stdout });
      let settledReady = false;

      rl.on('line', (line) => {
        if (!line.trim()) return;
        let msg: any;
        try {
          msg = JSON.parse(line);
        } catch {
          this.logger.warn(`Unexpected SFX worker stdout: ${line}`);
          return;
        }

        if (msg.status === 'ready') {
          this.isReady = true;
          this.device = msg.device ?? 'cpu';
          if (Array.isArray(msg.engines)) {
            this.availableEngines = msg.engines;
          }
          if (Array.isArray(msg.models)) {
            this.models = msg.models;
          }
          this.logger.log(
            `SFX worker ready on device=${this.device} (engines=${this.availableEngines.join(', ') || 'none'})`,
          );
          if (!settledReady) {
            settledReady = true;
            resolveReady();
          }
          return;
        }

        if (msg.id && this.pending.has(msg.id)) {
          const entry = this.pending.get(msg.id)!;
          this.pending.delete(msg.id);
          if (this.activeJobId === msg.id) {
            this.activeJobId = null;
          }
          if (msg.ok) {
            if (Array.isArray(msg.engines)) {
              this.availableEngines = msg.engines;
            }
            if (Array.isArray(msg.models)) {
              this.models = msg.models;
            }
            entry.resolve({
              sampleRate: Number(msg.sampleRate ?? 16000),
              generationMs: Number(msg.generationMs ?? 0),
              enhancedPrompt: msg.enhancedPrompt ?? null,
            });
          } else {
            entry.reject(
              new InternalServerErrorException(
                msg.error ?? 'SFX generation failed',
              ),
            );
          }
          this.dispatchNextJob();
        }
      });

      child.stderr.on('data', (chunk: Buffer) => {
        const text = chunk.toString().trim();
        if (text) {
          this.logger.log(`[sfx_worker] ${text}`);
        }
      });

      child.on('exit', (code, signal) => {
        this.logger.warn(
          `Python SFX worker exited (code=${code}, signal=${signal})`,
        );
        this.isReady = false;
        this.worker = null;
        this.readyPromise = null;

        const err = new InternalServerErrorException(
          `SFX worker exited unexpectedly (code=${code})`,
        );
        if (!settledReady) {
          settledReady = true;
          rejectReady(err);
        }
        for (const [, entry] of this.pending) {
          entry.reject(err);
        }
        this.pending.clear();
        this.activeJobId = null;
        while (this.jobQueue.length > 0) {
          this.jobQueue.shift()!.reject(err);
        }
      });
    });

    return this.readyPromise;
  }
}
