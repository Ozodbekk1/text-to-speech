import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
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

export type GenerationSource =
  | 'studio'
  | 'voice_design'
  | 'voice_cloning'
  | 'sound_fx'
  | 'preview'
  | 'api';

export type SpeedMode = 'standard' | 'fast' | 'turbo';

export type TtsEmotion =
  | 'auto'
  | 'neutral'
  | 'happy'
  | 'laughing'
  | 'angry'
  | 'sad'
  | 'crying'
  | 'excited'
  | 'surprised'
  | 'whisper'
  | 'curious';

export interface SynthesizeOptions {
  engine?: 'omnivoice' | 'kokoro';
  language?: string;
  voice?: string;
  speed?: number;
  gender?: string;
  age?: string;
  pitch?: string;
  style?: string;
  accent?: string;
  instruct?: string;
  emotion?: TtsEmotion | string;
  autoEmotion?: boolean;
  emotionIntensity?: number;
  refAudioBase64?: string;
  refText?: string;
  filename?: string;
  isPreview?: boolean;
  speedMode?: SpeedMode;
  priority?: number;
  numStep?: number;
  source?: GenerationSource;
}

export interface SynthesizeResult {
  id: string;
  filename: string;
  filePath: string;
  sampleRate: number;
  audioUrl: string;
  charsUsed: number;
  tokensUsed: number;
  textCharCount: number;
  costMultiplier: number;
  source: GenerationSource;
  remainingChars: number;
  generationMs: number;
  speedMode: SpeedMode;
  speedLabel: string;
  resolvedEmotion: string;
  autoDetectedEmotion: boolean;
  appliedTags: string[];
}

interface PendingRequest {
  resolve: (value: {
    outputPath: string;
    sampleRate: number;
    generationMs: number;
    resolvedEmotion: string;
    autoDetectedEmotion: boolean;
    appliedTags: string[];
  }) => void;
  reject: (reason?: unknown) => void;
}

interface QueuedSynthesisJob {
  id: string;
  priority: number;
  enqueuedAt: number;
  payloadJson: string;
  resolve: (value: {
    outputPath: string;
    sampleRate: number;
    generationMs: number;
    resolvedEmotion: string;
    autoDetectedEmotion: boolean;
    appliedTags: string[];
  }) => void;
  reject: (reason?: unknown) => void;
}

@Injectable()
export class TtsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TtsService.name);
  private readonly backendRoot: string;
  private readonly audioDir: string;
  private readonly workerScript: string;
  private readonly pythonBin: string;

  private worker: ChildProcessWithoutNullStreams | null = null;
  private readyPromise: Promise<void> | null = null;
  private isReady = false;
  private device = 'unknown';
  private availableEngines: string[] = [];
  private availableVoices: string[] = [];
  private readonly pending = new Map<string, PendingRequest>();
  private readonly jobQueue: QueuedSynthesisJob[] = [];
  private activeJobId: string | null = null;

  constructor(private readonly dbService: DatabaseService) {
    const cwd = process.cwd();
    this.backendRoot = fs.existsSync(path.join(cwd, 'python', 'tts_worker.py'))
      ? cwd
      : path.join(cwd, 'backend');

    this.audioDir = process.env.AUDIO_DIR
      ? path.resolve(process.env.AUDIO_DIR)
      : path.resolve(this.backendRoot, '..', 'audio');

    this.workerScript = path.join(this.backendRoot, 'python', 'tts_worker.py');

    const venvPython =
      process.platform === 'win32'
        ? path.join(this.backendRoot, '.venv', 'Scripts', 'python.exe')
        : path.join(this.backendRoot, '.venv', 'bin', 'python');
    this.pythonBin = fs.existsSync(venvPython)
      ? venvPython
      : process.platform === 'win32'
        ? 'python'
        : 'python3';
  }

  onModuleInit() {
    fs.mkdirSync(this.audioDir, { recursive: true });
    if (process.env.SKIP_TTS_WORKER === 'true') {
      return;
    }
    this.ensureWorkerStarted().catch((err) => {
      this.logger.error(
        `Background worker startup failed: ${err?.message ?? err}`,
      );
    });
  }

  onModuleDestroy() {
    if (this.worker && !this.worker.killed) {
      this.worker.kill('SIGTERM');
    }
  }

  getStatus() {
    return {
      ready: this.isReady,
      device: this.device,
      engines: this.availableEngines,
      audioDir: this.audioDir,
      voicesCount: this.availableVoices.length,
    };
  }

  getVoices() {
    if (this.availableVoices.length > 0) {
      return this.availableVoices.map((id) => {
        const prefix = id.slice(0, 2);
        return {
          id,
          name: id.slice(3).replace(/_/g, ' '),
          accent: this.describeAccent(prefix),
          languageCode: this.voiceLanguageCode(prefix),
          gender: id[1] === 'f' ? 'female' : id[1] === 'm' ? 'male' : 'unknown',
        };
      });
    }
    return [
      {
        id: 'omnivoice_default',
        name: 'OmniVoice Neural (Auto)',
        accent: 'Multilingual',
        languageCode: 'en-us',
        gender: 'auto',
      },
    ];
  }

  getLanguages() {
    return [
      { code: 'auto', name: 'Auto (Detect Language)', sampleText: '' },
      { code: 'en-us', name: 'English (US)', sampleText: 'Hello! Welcome to Voiceone neural speech studio.' },
      { code: 'en-gb', name: 'English (UK)', sampleText: 'Good afternoon! This is a British English voice test.' },
      { code: 'uz', name: 'Uzbek', sampleText: "Salom! Voiceone neyron ovoz studiyasiga xush kelibsiz." },
      { code: 'ru', name: 'Russian', sampleText: 'Привет! Добро пожаловать в студию нейросетевого синтеза речи.' },
      { code: 'tr', name: 'Turkish', sampleText: 'Merhaba! Yapay zeka ses stüdyosuna hoş geldiniz.' },
      { code: 'es', name: 'Spanish', sampleText: '¡Hola! Bienvenido a nuestro estudio de voz neuronal.' },
      { code: 'fr-fr', name: 'French', sampleText: 'Bonjour ! Bienvenue dans notre studio de synthèse vocale.' },
      { code: 'de', name: 'German', sampleText: 'Hallo! Willkommen in unserem neuronalen Sprachstudio.' },
      { code: 'it', name: 'Italian', sampleText: 'Ciao! Benvenuto nel nostro studio di sintesi vocale.' },
      { code: 'pt-br', name: 'Portuguese', sampleText: 'Olá! Bem-vindo ao nosso estúdio de voz neural.' },
      { code: 'ar', name: 'Arabic', sampleText: 'مرحبا بكم في استوديو تحويل النص إلى كلام.' },
      { code: 'hi', name: 'Hindi', sampleText: 'नमस्ते! हमारे न्यूरल टेक्स्ट टू स्पीच स्टूडियो में आपका स्वागत है।' },
      { code: 'ja', name: 'Japanese', sampleText: 'こんにちは！ニューラル音声合成スタジオへようこそ。' },
      { code: 'cmn', name: 'Mandarin Chinese', sampleText: '你好！欢迎使用神经网络语音合成工作室。' },
      { code: 'ko', name: 'Korean', sampleText: '안녕하세요! 신경망 음성 합성 스튜디오에 오신 것을 환영합니다.' },
    ];
  }

  getEmotions() {
    return {
      emotions: [
        {
          id: 'auto',
          label: 'Auto-Detect (Smart)',
          description: 'Automatically infers emotion, prosody, and vocal behaviors from your text.',
        },
        {
          id: 'neutral',
          label: 'Natural Studio',
          description: 'Clean, balanced studio narration.',
        },
        {
          id: 'happy',
          label: 'Cheerful',
          description: 'Warm, smiling, upbeat delivery.',
        },
        {
          id: 'laughing',
          label: 'Laughing',
          description: 'Joyful laughter and playful inflection ([laughter]).',
        },
        {
          id: 'angry',
          label: 'Angry / Intense',
          description: 'Assertive, sharp vocal intensity ([dissatisfaction-hnn]).',
        },
        {
          id: 'sad',
          label: 'Sad / Melancholic',
          description: 'Subdued, reflective pace with gentle sighs ([sigh]).',
        },
        {
          id: 'crying',
          label: 'Tearful / Crying',
          description: 'Fragile, emotional voice with sighing breath and subtle vocal tremor.',
        },
        {
          id: 'excited',
          label: 'Excited',
          description: 'Energetic, enthusiastic delivery ([surprise-wa]).',
        },
        {
          id: 'surprised',
          label: 'Surprised / Shocked',
          description: 'Startled gasp and elevated pitch ([surprise-ah]).',
        },
        {
          id: 'whisper',
          label: 'Whisper',
          description: 'Soft, intimate whispered speech.',
        },
        {
          id: 'curious',
          label: 'Curious / Questioning',
          description: 'Inquisitive conversational tone ([question-oh]).',
        },
      ],
      behaviorTags: [
        { tag: '[laughter]', label: 'Laugh', description: 'Natural chuckle / laughter' },
        { tag: '[sigh]', label: 'Sigh', description: 'Emotional sigh or breathy exhale' },
        { tag: '[dissatisfaction-hnn]', label: 'Angry Grunt', description: 'Frustrated / annoyed vocal sound' },
        { tag: '[surprise-ah]', label: 'Gasp', description: 'Startled or shocked gasp' },
        { tag: '[surprise-wa]', label: 'Wow!', description: 'Amazed / excited reaction' },
        { tag: '[surprise-oh]', label: 'Oh!', description: 'Surprised realization' },
        { tag: '[question-oh]', label: 'Questioning Oh?', description: 'Curious rising inflection' },
        { tag: '[confirmation-en]', label: 'Mm-hmm', description: 'Affirmative vocal nod' },
        { tag: '[pause]', label: 'Pause', description: 'Dramatic beat / breath pause' },
      ],
    };
  }

  getAudioFilePath(filename: string): string {
    const safeName = path.basename(filename);
    const fullPath = path.join(this.audioDir, safeName);
    if (!fs.existsSync(fullPath)) {
      throw new NotFoundException(`Audio file "${safeName}" not found`);
    }
    return fullPath;
  }

  getAudioFilePathForUser(
    filename: string,
    userId: string,
    role: 'user' | 'admin',
  ): string {
    const safeName = path.basename(filename);
    if (role !== 'admin') {
      const ownerRow = this.dbService.connection
        .prepare('SELECT user_id FROM tts_generations WHERE filename = ? LIMIT 1')
        .get(safeName) as { user_id: string } | undefined;

      if (!ownerRow) {
        throw new NotFoundException(`Audio file "${safeName}" not found`);
      }
      if (ownerRow.user_id !== userId) {
        throw new ForbiddenException('You do not have permission to access this audio file.');
      }
    }
    return this.getAudioFilePath(safeName);
  }

  getHistory(userId: string, limit = 50) {
    const safeLimit = Math.min(100, Math.max(1, limit));
    const rows = this.dbService.connection
      .prepare(
        `SELECT id, text_preview, char_count, tokens_used, voice, language, speed, emotion, filename, sample_rate, source, created_at
         FROM tts_generations
         WHERE user_id = ? AND source != 'preview'
         ORDER BY created_at DESC
         LIMIT ?`,
      )
      .all(userId, safeLimit * 2) as Array<{
      id: string;
      text_preview: string;
      char_count: number;
      tokens_used: number;
      voice: string;
      language: string;
      speed: number;
      emotion: string;
      filename: string;
      sample_rate: number;
      source: string;
      created_at: string;
    }>;

    // Only return generated clips whose WAV file actually exists on disk
    const existing = rows.filter((r) =>
      fs.existsSync(path.join(this.audioDir, path.basename(r.filename))),
    );

    return existing.slice(0, safeLimit).map((r) => ({
      id: r.id,
      textPreview: r.text_preview,
      charCount: r.char_count,
      tokensUsed: r.tokens_used || r.char_count,
      voice: r.voice,
      language: r.language,
      speed: r.speed,
      emotion: r.emotion || 'neutral',
      filename: r.filename,
      sampleRate: r.sample_rate,
      source: r.source,
      audioUrl: `/tts/audio/${encodeURIComponent(r.filename)}`,
      createdAt: r.created_at,
    }));
  }

  deleteHistoryItem(userId: string, id: string) {
    const db = this.dbService.connection;
    const row = db
      .prepare(
        'SELECT id, filename FROM tts_generations WHERE id = ? AND user_id = ?',
      )
      .get(id, userId) as { id: string; filename: string } | undefined;

    if (!row) {
      throw new NotFoundException(`Generation "${id}" not found.`);
    }

    db.prepare('DELETE FROM tts_generations WHERE id = ?').run(id);
    const filePath = path.join(this.audioDir, path.basename(row.filename));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    return { message: 'Audio generation deleted.', id };
  }

  private calculateTokenCost(
    charCount: number,
    engine: 'omnivoice' | 'kokoro',
    options: SynthesizeOptions,
  ): { tokens: number; multiplier: number } {
    if (options.refAudioBase64 && options.refAudioBase64.trim()) {
      return {
        tokens: Math.max(100, charCount * 3),
        multiplier: 3,
      };
    }
    if (
      (options.isPreview || options.source === 'preview') &&
      engine === 'kokoro' &&
      charCount <= 120
    ) {
      return {
        tokens: Math.max(20, charCount),
        multiplier: 1,
      };
    }
    if (engine === 'kokoro') {
      return {
        tokens: Math.max(25, charCount),
        multiplier: 1,
      };
    }
    return {
      tokens: Math.max(50, charCount * 2),
      multiplier: 2,
    };
  }

  async synthesizeForUser(
    auth: AuthenticatedContext,
    text: string,
    options: SynthesizeOptions = {},
  ): Promise<SynthesizeResult> {
    const trimmed = text.trim();
    const charCount = trimmed.length;
    if (charCount === 0) {
      throw new BadRequestException('Text must not be empty.');
    }

    if (charCount > auth.plan.max_chars_per_request) {
      throw new BadRequestException(
        `Text length (${charCount}) exceeds the ${auth.plan.max_chars_per_request} character/request limit on the ${auth.plan.name} plan.`,
      );
    }

    const engine: 'omnivoice' | 'kokoro' = options.engine ?? 'omnivoice';
    const source: GenerationSource = options.isPreview
      ? 'preview'
      : options.source ??
        (auth.authType === 'api_key'
          ? 'api'
          : options.refAudioBase64
            ? 'voice_cloning'
            : 'studio');

    const { tokens: tokenCost, multiplier: costMultiplier } =
      this.calculateTokenCost(charCount, engine, { ...options, source });

    if (auth.user.chars_used + tokenCost > auth.plan.monthly_char_limit) {
      throw new HttpException(
        {
          statusCode: HttpStatus.PAYMENT_REQUIRED,
          error: 'Monthly token quota exceeded',
          message: `This request requires ${tokenCost} tokens (${costMultiplier}x rate), exceeding your remaining balance (${Math.max(0, auth.plan.monthly_char_limit - auth.user.chars_used)}/${auth.plan.monthly_char_limit} tokens on ${auth.plan.name} plan). Upgrade your plan to continue.`,
          tokensRequired: tokenCost,
          charsUsed: auth.user.chars_used,
          monthlyCharLimit: auth.plan.monthly_char_limit,
        },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }

    const voice =
      engine === 'kokoro'
        ? options.voice ?? 'af_heart'
        : options.refAudioBase64
          ? 'OmniVoice Clone'
          : options.instruct?.trim()
            ? 'OmniVoice Custom'
            : `OmniVoice (${options.gender ?? 'female'})`;

    const language =
      options.language && options.language !== 'auto'
        ? options.language
        : engine === 'kokoro'
          ? this.voiceLanguageCode((options.voice ?? 'af_heart').slice(0, 2))
          : 'auto';
    const speed = options.speed ?? 1.0;
    const speedProfile = this.resolvePlanSpeedProfile(
      auth.plan.id,
      options.speedMode,
    );

    const synth = await this.runWorkerSynthesis(trimmed, {
      engine,
      voice: options.voice ?? 'af_heart',
      language,
      speed,
      gender: options.gender,
      age: options.age,
      pitch: options.pitch,
      style: options.style,
      accent: options.accent,
      instruct: options.instruct,
      emotion: options.emotion ?? 'auto',
      autoEmotion:
        options.autoEmotion !== undefined
          ? options.autoEmotion
          : !options.isPreview,
      emotionIntensity: options.emotionIntensity ?? 0.75,
      refAudioBase64: options.refAudioBase64,
      refText: options.refText,
      filename: options.filename,
      speedMode: speedProfile.mode,
      priority: speedProfile.priority,
      numStep: speedProfile.numStep,
    });

    const generationId = randomUUID();
    const createdAt = new Date().toISOString();
    const db = this.dbService.connection;
    let remainingChars = 0;

    // Atomic quota deduction to prevent concurrent race conditions on Free/paid tiers
    db.exec('BEGIN IMMEDIATE');
    try {
      const fresh = db
        .prepare('SELECT chars_used FROM users WHERE id = ?')
        .get(auth.user.id) as { chars_used: number } | undefined;

      const currentUsed = fresh?.chars_used ?? auth.user.chars_used;
      if (currentUsed + tokenCost > auth.plan.monthly_char_limit) {
        db.exec('ROLLBACK');
        if (fs.existsSync(synth.filePath)) {
          fs.unlinkSync(synth.filePath);
        }
        throw new HttpException(
          {
            statusCode: HttpStatus.PAYMENT_REQUIRED,
            error: 'Monthly token quota exceeded',
            message: `Monthly token quota exceeded (${currentUsed}/${auth.plan.monthly_char_limit} tokens used on ${auth.plan.name} plan).`,
            tokensRequired: tokenCost,
            charsUsed: currentUsed,
            monthlyCharLimit: auth.plan.monthly_char_limit,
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
        charCount,
        tokenCost,
        voice,
        language,
        speed,
        synth.resolvedEmotion,
        synth.filename,
        synth.sampleRate,
        source,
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
      ...synth,
      charsUsed: tokenCost,
      tokensUsed: tokenCost,
      textCharCount: charCount,
      costMultiplier,
      source,
      remainingChars,
      speedMode: speedProfile.mode,
      speedLabel: speedProfile.label,
    };
  }

  private resolvePlanSpeedProfile(
    planId: string,
    requested?: SpeedMode,
  ): { mode: SpeedMode; priority: number; numStep: number; label: string } {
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
      return {
        mode: 'turbo',
        priority: 0,
        numStep: 8,
        label: '3x Ultra Turbo',
      };
    }
    if (mode === 'fast') {
      return {
        mode: 'fast',
        priority: 1,
        numStep: 12,
        label: '2x Priority Fast',
      };
    }
    return {
      mode: 'standard',
      priority: 2,
      numStep: 16,
      label: 'Standard Speed',
    };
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

  protected async runWorkerSynthesis(
    text: string,
    options: SynthesizeOptions = {},
  ): Promise<{
    filename: string;
    filePath: string;
    sampleRate: number;
    audioUrl: string;
    generationMs: number;
    resolvedEmotion: string;
    autoDetectedEmotion: boolean;
    appliedTags: string[];
  }> {
    await this.ensureWorkerStarted();

    if (!this.worker || this.worker.killed) {
      throw new InternalServerErrorException('TTS worker is not running');
    }

    fs.mkdirSync(this.audioDir, { recursive: true });

    const filename = this.buildSafeFilename(options.filename);
    const outputPath = path.join(this.audioDir, filename);
    const id = randomUUID();
    const startedAt = Date.now();

    const result = await new Promise<{
      outputPath: string;
      sampleRate: number;
      generationMs: number;
      resolvedEmotion: string;
      autoDetectedEmotion: boolean;
      appliedTags: string[];
    }>((resolve, reject) => {
      const payloadJson = JSON.stringify({
        id,
        text,
        outputPath,
        engine: options.engine ?? 'omnivoice',
        language: options.language,
        voice: options.voice,
        speed: options.speed,
        speedMode: options.speedMode ?? 'standard',
        numStep: options.numStep,
        gender: options.gender,
        age: options.age,
        pitch: options.pitch,
        style: options.style,
        accent: options.accent,
        instruct: options.instruct,
        emotion: options.emotion ?? 'auto',
        autoEmotion: options.autoEmotion ?? true,
        emotionIntensity: options.emotionIntensity ?? 0.75,
        refAudioBase64: options.refAudioBase64,
        refText: options.refText,
      });
      this.jobQueue.push({
        id,
        priority: options.priority ?? 2,
        enqueuedAt: startedAt,
        payloadJson,
        resolve,
        reject,
      });
      this.dispatchNextJob();
    });

    return {
      filename,
      filePath: result.outputPath,
      sampleRate: result.sampleRate,
      audioUrl: `/tts/audio/${encodeURIComponent(filename)}`,
      generationMs: result.generationMs || Math.max(1, Date.now() - startedAt),
      resolvedEmotion: result.resolvedEmotion || 'neutral',
      autoDetectedEmotion: Boolean(result.autoDetectedEmotion),
      appliedTags: Array.isArray(result.appliedTags) ? result.appliedTags : [],
    };
  }

  private voiceLanguageCode(prefix: string): string {
    const map: Record<string, string> = {
      af: 'en-us',
      am: 'en-us',
      bf: 'en-gb',
      bm: 'en-gb',
      ef: 'es',
      em: 'es',
      ff: 'fr-fr',
      hf: 'hi',
      hm: 'hi',
      if: 'it',
      im: 'it',
      jf: 'ja',
      jm: 'ja',
      pf: 'pt-br',
      pm: 'pt-br',
      zf: 'cmn',
      zm: 'cmn',
    };
    return map[prefix] ?? 'en-us';
  }

  private describeAccent(prefix: string): string {
    const map: Record<string, string> = {
      af: 'American English',
      am: 'American English',
      bf: 'British English',
      bm: 'British English',
      ef: 'Spanish',
      em: 'Spanish',
      ff: 'French',
      hf: 'Hindi',
      hm: 'Hindi',
      if: 'Italian',
      im: 'Italian',
      jf: 'Japanese',
      jm: 'Japanese',
      pf: 'Portuguese',
      pm: 'Portuguese',
      zf: 'Mandarin Chinese',
      zm: 'Mandarin Chinese',
    };
    return map[prefix] ?? 'Multilingual';
  }

  private buildSafeFilename(requested?: string): string {
    if (requested && requested.trim()) {
      const base = path
        .basename(requested.trim())
        .replace(/[^a-zA-Z0-9._-]/g, '_');
      return base.toLowerCase().endsWith('.wav') ? base : `${base}.wav`;
    }
    return `tts_${Date.now()}_${randomUUID().slice(0, 8)}.wav`;
  }

  private ensureWorkerStarted(): Promise<void> {
    if (this.readyPromise) {
      return this.readyPromise;
    }

    this.readyPromise = new Promise<void>((resolveReady, rejectReady) => {
      this.logger.log(
        `Starting Python TTS worker (${this.pythonBin} ${this.workerScript})`,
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
          this.logger.warn(`Unexpected worker stdout: ${line}`);
          return;
        }

        if (msg.status === 'ready') {
          this.isReady = true;
          this.device = msg.device ?? 'unknown';
          this.availableEngines = Array.isArray(msg.engines) ? msg.engines : [];
          this.availableVoices = Array.isArray(msg.voices) ? msg.voices : [];
          this.logger.log(
            `TTS worker ready on device=${this.device} (${this.availableVoices.length} voices)`,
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
            entry.resolve({
              outputPath: msg.outputPath,
              sampleRate: msg.sampleRate ?? 24000,
              generationMs: Number(msg.generationMs ?? 0),
              resolvedEmotion: String(msg.resolvedEmotion ?? 'neutral'),
              autoDetectedEmotion: Boolean(msg.autoDetectedEmotion),
              appliedTags: Array.isArray(msg.appliedTags)
                ? msg.appliedTags.map(String)
                : [],
            });
          } else {
            entry.reject(
              new InternalServerErrorException(msg.error ?? 'TTS failed'),
            );
          }
          this.dispatchNextJob();
        }
      });

      child.stderr.on('data', (chunk: Buffer) => {
        const text = chunk.toString().trim();
        if (text) {
          this.logger.log(`[worker] ${text}`);
        }
      });

      child.on('exit', (code, signal) => {
        this.logger.warn(
          `Python worker exited (code=${code}, signal=${signal})`,
        );
        this.isReady = false;
        this.worker = null;
        this.readyPromise = null;

        const err = new InternalServerErrorException(
          `TTS worker exited unexpectedly (code=${code})`,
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
