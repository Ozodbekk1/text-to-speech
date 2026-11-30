'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AudioWaveform,
  Download,
  Globe,
  Loader2,
  Mic,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import {
  apiFetch,
  audioDownloadUrl,
  LanguageItem,
  TtsHistoryItem,
  VoiceItem,
} from '@/lib/api';

const KOKORO_LANGS = new Set([
  'en-us',
  'en-gb',
  'es',
  'fr-fr',
  'it',
  'pt-br',
  'hi',
  'ja',
  'cmn',
]);

const PRESETS = [
  {
    label: 'Product Launch',
    text: 'Introducing VoxForge Studio. Turn any script into lifelike, studio-grade voiceovers in under a second with fifty-four neural voices.',
  },
  {
    label: 'Podcast Intro',
    text: 'Welcome back to Future Builders, the show where engineers and founders unpack how AI products are built from scratch.',
  },
  {
    label: 'Audiobook',
    text: 'The rain tapped softly against the observatory glass as the last signal from orbit finally arrived on the console.',
  },
];

export default function StudioPage() {
  const { token, user, plan, refreshProfile } = useAuth();
  const [engine, setEngine] = useState<'omnivoice' | 'kokoro'>('omnivoice');
  const [voices, setVoices] = useState<VoiceItem[]>([]);
  const [selectedVoice, setSelectedVoice] = useState('af_heart');
  const [languages, setLanguages] = useState<LanguageItem[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState('auto');
  const [gender, setGender] = useState<'auto' | 'female' | 'male'>('female');
  const [age, setAge] = useState<string>('young adult');
  const [pitch, setPitch] = useState<string>('moderate pitch');
  const [style, setStyle] = useState<'normal' | 'whisper'>('normal');
  const [speed, setSpeed] = useState(1.0);
  const [refAudioBase64, setRefAudioBase64] = useState<string | null>(null);
  const [refAudioName, setRefAudioName] = useState<string | null>(null);
  const [refText, setRefText] = useState('');
  const [text, setText] = useState(PRESETS[0].text);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [latestAudio, setLatestAudio] = useState<{
    audioUrl: string;
    filename: string;
    sampleRate: number;
  } | null>(null);
  const [history, setHistory] = useState<TtsHistoryItem[]>([]);

  useEffect(() => {
    Promise.all([
      apiFetch<{ voices: VoiceItem[] }>('/tts/voices'),
      apiFetch<{ languages: LanguageItem[] }>('/tts/languages'),
    ])
      .then(([vRes, lRes]) => {
        setVoices(vRes.voices);
        setLanguages(lRes.languages);
      })
      .catch(() => {});
  }, []);

  const loadHistory = useCallback(async () => {
    if (!token) {
      setHistory([]);
      return;
    }
    try {
      const res = await apiFetch<{ history: TtsHistoryItem[] }>(
        '/tts/history?limit=15',
        { token },
      );
      setHistory(res.history);
    } catch {
      // ignore
    }
  }, [token]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const activeLanguageObj = useMemo(
    () => languages.find((l) => l.code === selectedLanguage),
    [languages, selectedLanguage],
  );

  const voiceDesignPreview = useMemo(() => {
    const parts: string[] = [];
    if (gender !== 'auto') parts.push(gender);
    if (age !== 'auto') parts.push(age);
    if (pitch !== 'auto') parts.push(pitch);
    if (style !== 'normal') parts.push(style);
    return parts.join(', ') || 'Auto (OmniVoice picks)';
  }, [gender, age, pitch, style]);

  const availableLanguages = useMemo(() => {
    if (engine === 'kokoro') {
      return languages.filter((l) => KOKORO_LANGS.has(l.code));
    }
    return languages;
  }, [engine, languages]);

  const kokoroVoices = useMemo(() => {
    const byLang = voices.filter((v) => v.languageCode === selectedLanguage);
    return byLang.length > 0 ? byLang : voices;
  }, [voices, selectedLanguage]);

  const handleEngineChange = (nextEngine: 'omnivoice' | 'kokoro') => {
    setEngine(nextEngine);
    if (nextEngine === 'kokoro') {
      const nextLang = KOKORO_LANGS.has(selectedLanguage)
        ? selectedLanguage
        : 'en-us';
      setSelectedLanguage(nextLang);
      const matching = voices.filter((v) => v.languageCode === nextLang);
      if (matching.length > 0) {
        setSelectedVoice(matching[0].id);
      } else if (voices.length > 0) {
        setSelectedVoice(voices[0].id);
      }
    }
  };

  const handleLanguageChange = (langCode: string) => {
    setSelectedLanguage(langCode);
    const matching = voices.filter((v) => v.languageCode === langCode);
    if (matching.length > 0) {
      setSelectedVoice(matching[0].id);
    }
  };

  const handleRefAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRefAudioBase64(reader.result);
        setRefAudioName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    if (!token) return;
    setError('');
    setGenerating(true);
    try {
      const res = await apiFetch<{
        filename: string;
        audioUrl: string;
        sampleRate: number;
      }>('/tts', {
        method: 'POST',
        token,
        body: JSON.stringify({
          text,
          engine,
          language: selectedLanguage,
          speed,
          ...(engine === 'kokoro'
            ? {
                voice: selectedVoice,
                ...(gender !== 'auto' ? { gender } : {}),
              }
            : {
                ...(refAudioBase64
                  ? {
                      refAudioBase64,
                      ...(refText.trim() ? { refText: refText.trim() } : {}),
                    }
                  : {
                      ...(gender !== 'auto' ? { gender } : {}),
                      ...(age !== 'auto' ? { age } : {}),
                      ...(pitch !== 'auto' ? { pitch } : {}),
                      ...(style !== 'normal' ? { style } : {}),
                    }),
              }),
        }),
      });
      setLatestAudio({
        audioUrl: audioDownloadUrl(res.audioUrl),
        filename: res.filename,
        sampleRate: res.sampleRate,
      });
      await Promise.all([loadHistory(), refreshProfile()]);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to generate speech.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteHistory = async (id: string) => {
    if (!token) return;
    try {
      await apiFetch(`/tts/history/${id}`, { method: 'DELETE', token });
      setHistory((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // ignore
    }
  };

  const maxChars = plan?.max_chars_per_request ?? 1000;
  const monthlyLimit = plan?.monthly_char_limit ?? 10000;
  const remaining = plan
    ? Math.max(0, monthlyLimit - (user?.chars_used ?? 0))
    : 10000;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Hero Banner */}
      <div className="relative mb-10 overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-slate-900/90 via-slate-900/60 to-indigo-950/40 p-7 sm:p-9 shadow-2xl">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-cyan-400/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Kokoro ONNX Neural Engine · 54 Voices · 24 kHz Studio Audio
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Craft lifelike speech{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-violet-300 to-cyan-300 bg-clip-text text-transparent">
                in milliseconds
              </span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">
              Write or paste your script, pick from 54 expressive voices across
              multiple accents, fine-tune pacing, and export crisp 24 kHz WAV
              audio—or automate via our REST API.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-end">
            {user ? (
              <div className="rounded-2xl border border-white/10 bg-slate-950/70 px-5 py-3.5 backdrop-blur-md">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Zap className="h-3.5 w-3.5 text-cyan-400" />
                  Monthly Quota Remaining
                </div>
                <div className="mt-1 text-xl font-bold text-white">
                  {remaining.toLocaleString()}{' '}
                  <span className="text-xs font-normal text-slate-400">
                    / {monthlyLimit.toLocaleString()} chars
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/register"
                  className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:opacity-90 transition"
                >
                  Start Free (10k chars)
                </Link>
                <Link
                  href="/pricing"
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 transition"
                >
                  View Pricing
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-3xl border border-white/[0.08] bg-slate-900/55 p-6 shadow-2xl backdrop-blur-xl">
            {/* Model Engine Selector */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-slate-950/70 p-2">
              <div className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Local Engine
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-900 p-1">
                <button
                  type="button"
                  onClick={() => handleEngineChange('omnivoice')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    engine === 'omnivoice'
                      ? 'bg-indigo-500 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  OmniVoice (Design + Clone)
                </button>
                <button
                  type="button"
                  onClick={() => handleEngineChange('kokoro')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    engine === 'kokoro'
                      ? 'bg-cyan-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Kokoro ONNX (54 Voices)
                </button>
              </div>
            </div>

            {/* Voice Design & Language Controls */}
            <div className="mb-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/[0.07] bg-slate-950/70 p-3.5">
                  <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <Globe className="h-3.5 w-3.5 text-indigo-400" />
                    Language
                  </label>
                  <select
                    value={selectedLanguage}
                    onChange={(e) => handleLanguageChange(e.target.value)}
                    className="w-full bg-transparent text-sm font-medium text-white focus:outline-none"
                  >
                    {(availableLanguages.length > 0
                      ? availableLanguages
                      : [{ code: engine === 'kokoro' ? 'en-us' : 'auto', name: engine === 'kokoro' ? 'English (US)' : 'Auto (Detect Language)', sampleText: '' }]
                    ).map((lang) => (
                      <option
                        key={lang.code}
                        value={lang.code}
                        className="bg-slate-900"
                      >
                        {lang.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-slate-950/70 p-3.5">
                  <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
                    Gender
                  </label>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-900 p-1">
                    {(['auto', 'female', 'male'] as const).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGender(g)}
                        className={`rounded-lg py-1 text-xs font-semibold capitalize transition ${
                          gender === g
                            ? 'bg-indigo-500 text-white shadow'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/[0.07] bg-slate-950/70 p-3.5">
                  <label className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-violet-400" />
                      Speed
                    </span>
                    <span className="rounded-md bg-indigo-500/20 px-1.5 py-0.5 text-indigo-300">
                      {speed.toFixed(2)}x
                    </span>
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.05}
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="mt-1.5 w-full accent-indigo-500"
                  />
                </div>
              </div>

              {engine === 'omnivoice' ? (
                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-white/[0.07] bg-slate-950/70 p-3.5">
                      <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Age
                      </label>
                      <select
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        disabled={Boolean(refAudioBase64)}
                        className="w-full bg-transparent text-sm font-medium capitalize text-white focus:outline-none disabled:opacity-40"
                      >
                        {['auto', 'child', 'teenager', 'young adult', 'middle-aged', 'elderly'].map(
                          (a) => (
                            <option key={a} value={a} className="bg-slate-900">
                              {a}
                            </option>
                          ),
                        )}
                      </select>
                    </div>

                    <div className="rounded-2xl border border-white/[0.07] bg-slate-950/70 p-3.5">
                      <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Pitch
                      </label>
                      <select
                        value={pitch}
                        onChange={(e) => setPitch(e.target.value)}
                        disabled={Boolean(refAudioBase64)}
                        className="w-full bg-transparent text-sm font-medium capitalize text-white focus:outline-none disabled:opacity-40"
                      >
                        {[
                          'auto',
                          'very low pitch',
                          'low pitch',
                          'moderate pitch',
                          'high pitch',
                          'very high pitch',
                        ].map((p) => (
                          <option key={p} value={p} className="bg-slate-900">
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="rounded-2xl border border-white/[0.07] bg-slate-950/70 p-3.5">
                      <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Delivery Style
                      </label>
                      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-900 p-1">
                        {(['normal', 'whisper'] as const).map((s) => (
                          <button
                            key={s}
                            type="button"
                            disabled={Boolean(refAudioBase64)}
                            onClick={() => setStyle(s)}
                            className={`rounded-lg py-1 text-xs font-semibold capitalize transition disabled:opacity-40 ${
                              style === s
                                ? 'bg-cyan-500 text-slate-950 shadow'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Voice Cloning Box */}
                  <div className="rounded-2xl border border-indigo-500/25 bg-indigo-950/20 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200">
                        <Mic className="h-4 w-4 text-indigo-400" />
                        Voice Cloning (Optional — overrides Voice Design)
                      </div>
                      {refAudioName && (
                        <button
                          type="button"
                          onClick={() => {
                            setRefAudioBase64(null);
                            setRefAudioName(null);
                            setRefText('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2.5 py-1 text-[11px] font-medium text-red-300 hover:bg-red-500/25"
                        >
                          <X className="h-3 w-3" />
                          Clear Clone Audio
                        </button>
                      )}
                    </div>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-indigo-400/35 bg-slate-950/60 px-3 py-2.5 text-xs text-slate-300 hover:border-indigo-400/70 transition">
                        <Upload className="h-4 w-4 text-indigo-400" />
                        <span className="truncate">
                          {refAudioName ?? 'Upload reference voice (.wav, .mp3)'}
                        </span>
                        <input
                          type="file"
                          accept="audio/*"
                          onChange={handleRefAudioUpload}
                          className="hidden"
                        />
                      </label>

                      <input
                        type="text"
                        value={refText}
                        onChange={(e) => setRefText(e.target.value)}
                        placeholder="Transcript of reference audio (optional)"
                        className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/[0.07] bg-slate-950/70 p-3.5">
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Kokoro ONNX Voice ({kokoroVoices.length})
                  </label>
                  <select
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                    className="w-full bg-transparent text-sm font-medium capitalize text-white focus:outline-none"
                  >
                    {kokoroVoices.map((v) => (
                      <option key={v.id} value={v.id} className="bg-slate-900">
                        {v.name} ({v.gender} · {v.accent})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Preset Chips */}
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">
                Try a preset:
              </span>
              {activeLanguageObj?.sampleText && (
                <button
                  type="button"
                  onClick={() => setText(activeLanguageObj.sampleText)}
                  className="rounded-full border border-indigo-400/35 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25 transition"
                >
                  Sample in {activeLanguageObj.name}
                </button>
              )}
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setText(preset.text)}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-300 hover:border-indigo-400/40 hover:bg-indigo-500/15 hover:text-white transition"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Script Editor */}
            <textarea
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter text to synthesize into speech..."
              className="w-full rounded-2xl border border-white/10 bg-slate-950/80 p-4 text-sm leading-relaxed text-white placeholder-slate-500 focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs">
                <span
                  className={
                    text.length > maxChars ? 'text-red-400 font-medium' : 'text-slate-400'
                  }
                >
                  {text.length.toLocaleString()} / {maxChars.toLocaleString()} chars
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-0.5 text-[11px] text-indigo-300">
                  Voice: {voiceDesignPreview}
                </span>
              </div>

              {user ? (
                <button
                  onClick={handleGenerate}
                  disabled={generating || !text.trim() || text.length > maxChars}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:opacity-95 disabled:opacity-50 transition"
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Synthesizing...
                    </>
                  ) : (
                    <>
                      <AudioWaveform className="h-4 w-4" />
                      Generate Speech
                    </>
                  )}
                </button>
              ) : (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:opacity-90 transition"
                >
                  Sign in to Generate
                </Link>
              )}
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}
          </div>

          {/* Audio Player Card */}
          {latestAudio && (
            <div className="rounded-3xl border border-indigo-400/30 bg-gradient-to-r from-indigo-950/50 via-slate-900/80 to-cyan-950/30 p-6 shadow-xl">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 items-center gap-1 rounded-xl bg-indigo-500/15 px-3">
                    {[0, 0.15, 0.3, 0.45, 0.2].map((delay, i) => (
                      <span
                        key={i}
                        style={{ animationDelay: `${delay}s` }}
                        className="eq-bar h-5 w-1 rounded-full bg-gradient-to-t from-indigo-400 to-cyan-300"
                      />
                    ))}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">
                      {latestAudio.filename}
                    </div>
                    <div className="text-xs text-slate-400">
                      {latestAudio.sampleRate} Hz · 16-bit PCM WAV
                    </div>
                  </div>
                </div>
                <a
                  href={latestAudio.audioUrl}
                  download={latestAudio.filename}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download WAV
                </a>
              </div>
              <audio
                key={latestAudio.audioUrl}
                controls
                autoPlay
                src={latestAudio.audioUrl}
                className="w-full"
              />
            </div>
          )}
        </div>

        {/* History Sidebar */}
        <div className="rounded-3xl border border-white/[0.08] bg-slate-900/55 p-6 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                Audio Library
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Your recent synthesized clips
              </p>
            </div>
            <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-300">
              {history.length}
            </span>
          </div>

          {!user ? (
            <div className="mt-8 rounded-2xl border border-dashed border-white/10 bg-slate-950/40 p-8 text-center text-sm text-slate-400">
              Sign in to save, replay, and download your generated audio clips.
            </div>
          ) : history.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-white/10 bg-slate-950/40 p-8 text-center text-sm text-slate-400">
              No clips yet. Click <strong>Generate Speech</strong> to create
              your first audio file.
            </div>
          ) : (
            <div className="mt-5 space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {history.map((item) => {
                const url = audioDownloadUrl(item.audioUrl);
                return (
                  <div
                    key={item.id}
                    className="group rounded-2xl border border-white/[0.07] bg-slate-950/65 p-4 hover:border-indigo-500/30 transition"
                  >
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-200">
                      {item.textPreview}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="rounded-md bg-white/5 px-2 py-0.5 font-medium text-slate-300">
                        {item.voice} · {item.speed}x · {item.charCount}c
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            setLatestAudio({
                              audioUrl: url,
                              filename: item.filename,
                              sampleRate: item.sampleRate,
                            })
                          }
                          title="Play"
                          className="rounded-lg bg-indigo-500/20 p-1.5 text-indigo-300 hover:bg-indigo-500/35 transition"
                        >
                          <Play className="h-3.5 w-3.5" />
                        </button>
                        <a
                          href={url}
                          download={item.filename}
                          title="Download"
                          className="rounded-lg bg-white/5 p-1.5 text-slate-300 hover:bg-white/15 transition"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        <button
                          onClick={() => handleDeleteHistory(item.id)}
                          title="Delete"
                          className="rounded-lg bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/25 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
