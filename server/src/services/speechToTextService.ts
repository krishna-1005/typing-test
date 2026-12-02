/**
 * VocaLearn — Backend Speech-to-Text (ASR) Service
 * Real speech recognition prioritizing Google Gemini audio transcription, with OpenAI Whisper
 * and Groq Whisper fallbacks, strict transcript validation, and explicit credential errors.
 * Never falls back silently to mock placeholder transcripts.
 */

import fs from 'fs';
import { config, redactSecrets } from '../config/env';

export type BoundaryDetectionMethod =
  | 'word-timestamp'
  | 'audio-silence'
  | 'fallback'
  | 'manual-override';

export interface SubtitleSegment {
  id: string;
  sentenceIndex: number;
  startMs: number;
  endMs: number;
  playbackEndMs?: number;
  boundaryDetectionMethod?: BoundaryDetectionMethod;
  confidence?: number;
  needsReview?: boolean;
  hasWordTimestamps?: boolean;
  text: string;
  speaker?: string;
}

export interface AsrWordTimestamp {
  word: string;
  start: number; // seconds
  end: number; // seconds
}

export interface AsrRawSegment {
  start: number; // seconds
  end: number; // seconds
  text: string;
}

export interface VerboseAsrPayload {
  text: string;
  language?: string;
  duration?: number;
  words?: AsrWordTimestamp[];
  segments?: AsrRawSegment[];
}

export interface TranscriptionResult {
  provider: string;
  model: string;
  language: string;
  durationMs: number;
  text: string;
  segments: SubtitleSegment[];
}

export interface ISpeechToTextProvider {
  name: string;
  model: string;
  isConfigured(): boolean;
  transcribe(
    audioFilePath: string,
    language?: string,
    externalSignal?: AbortSignal
  ): Promise<TranscriptionResult>;
}

const MAX_WHISPER_AUDIO_BYTES = 25 * 1024 * 1024;
const MAX_GEMINI_INLINE_BYTES = 15 * 1024 * 1024;
const GEMINI_REQUEST_TIMEOUT_MS = 90_000;
const WHISPER_REQUEST_TIMEOUT_MS = 90_000;
const GEMINI_FALLBACK_MODELS = ['gemini-3-flash-preview', 'gemini-3.5-flash-lite'];

function createTimeoutSignal(timeoutMs: number, externalSignal?: AbortSignal): {
  signal: AbortSignal;
  isTimedOut: () => boolean;
  cleanup: () => void;
} {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    isTimedOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

export interface GeminiTranscriptSegmentRaw {
  startSeconds: number;
  endSeconds: number;
  speaker?: string;
  text: string;
}

export interface GeminiTranscriptPayload {
  language?: string;
  durationSeconds?: number;
  segments?: GeminiTranscriptSegmentRaw[];
}

export const KNOWN_PLACEHOLDER_SENTENCES = [
  'Welcome to this video learning session on English listening and typing practice.',
  'Active listening enables you to comprehend natural conversational rhythm and tone.',
  'Typing what you hear strengthens vocabulary retention and syntactic accuracy.',
  'Practice every sentence carefully to maximize both speed and precision.',
];

/**
 * Converts real ASR words (preferred) or segments into sentence-level timestamped segments.
 * Preserves actual spoken words and real ASR timestamps without inventing text or intervals.
 */
export function buildSentenceSegmentsFromAsr(payload: VerboseAsrPayload): SubtitleSegment[] {
  const words = Array.isArray(payload.words)
    ? payload.words.filter((w) => w && typeof w.word === 'string' && w.word.trim().length > 0)
    : [];

  if (words.length > 0) {
    const sentences: SubtitleSegment[] = [];
    let currentWords: AsrWordTimestamp[] = [];

    const flushSentence = () => {
      if (currentWords.length === 0) return;
      const text = currentWords
        .map((w) => w.word.trim())
        .join(' ')
        .replace(/\s+([.,!?;:])/g, '$1')
        .trim();

      if (text.length > 0) {
        const startMs = Math.max(0, Math.round(currentWords[0].start * 1000));
        const rawEndMs = Math.round(currentWords[currentWords.length - 1].end * 1000);
        const endMs = Math.max(startMs + 200, rawEndMs);

        sentences.push({
          id: `asr-seg-${sentences.length}`,
          sentenceIndex: sentences.length,
          startMs,
          endMs,
          confidence: 0.95,
          needsReview: false,
          hasWordTimestamps: true,
          text,
        });
      }
      currentWords = [];
    };

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      currentWords.push(w);
      const token = w.word.trim();
      const nextWord = words[i + 1];

      const endsSentencePunct = /[.!?]["'”’)]*$/.test(token);
      const hasLongPauseAfter = nextWord ? nextWord.start - w.end >= 1.25 : false;
      const elapsedSec = currentWords[currentWords.length - 1].end - currentWords[0].start;
      const endsClauseOnLongRun = /[,;:]$/.test(token) && elapsedSec >= 10;
      const hasClausePause =
        /[,;:]$/.test(token) &&
        Boolean(nextWord && nextWord.start - w.end >= 0.35) &&
        currentWords.length >= 3 &&
        words.length - 1 - i >= 3;

      if (
        endsSentencePunct ||
        hasLongPauseAfter ||
        endsClauseOnLongRun ||
        hasClausePause ||
        currentWords.length >= 28
      ) {
        flushSentence();
      }
    }

    flushSentence();

    if (sentences.length > 0) {
      return sentences;
    }
  }

  // Fallback to ASR segment boundaries if word-level timestamps were not returned by provider
  const rawSegments = Array.isArray(payload.segments)
    ? payload.segments.filter((s) => s && typeof s.text === 'string' && s.text.trim().length > 0)
    : [];

  const result: SubtitleSegment[] = [];
  for (const seg of rawSegments) {
    const trimmed = seg.text.trim();
    const segStartMs = Math.max(0, Math.round(seg.start * 1000));
    const segEndMs = Math.max(segStartMs + 200, Math.round(seg.end * 1000));

    // Split multi-sentence Whisper segment proportionally only when multiple complete sentences exist inside one chunk
    const subSentences = trimmed
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"“‘'])/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (subSentences.length <= 1) {
      result.push({
        id: `asr-seg-${result.length}`,
        sentenceIndex: result.length,
        startMs: segStartMs,
        endMs: segEndMs,
        text: trimmed,
      });
    } else {
      const totalChars = subSentences.reduce((sum, s) => sum + s.length, 0) || 1;
      const totalDur = segEndMs - segStartMs;
      let cursorMs = segStartMs;

      subSentences.forEach((sentenceText, idx) => {
        const isLast = idx === subSentences.length - 1;
        const sliceMs = isLast
          ? segEndMs - cursorMs
          : Math.max(250, Math.round((sentenceText.length / totalChars) * totalDur));
        const nextEndMs = isLast ? segEndMs : Math.min(segEndMs, cursorMs + sliceMs);

        result.push({
          id: `asr-seg-${result.length}`,
          sentenceIndex: result.length,
          startMs: cursorMs,
          endMs: Math.max(cursorMs + 200, nextEndMs),
          text: sentenceText,
        });
        cursorMs = nextEndMs;
      });
    }
  }

  // Last fallback: single non-empty text returned with valid duration
  if (result.length === 0 && payload.text && payload.text.trim().length > 0) {
    const durMs = Math.max(500, Math.round((payload.duration || 5) * 1000));
    result.push({
      id: 'asr-seg-0',
      sentenceIndex: 0,
      startMs: 0,
      endMs: durMs,
      text: payload.text.trim(),
    });
  }

  return result;
}

/**
 * Validates that ASR transcription output is real, non-empty, timestamp-valid,
 * and free of instructional placeholder text.
 */
export function validateTranscriptionResult(result: TranscriptionResult): void {
  const fullText = result.text.trim();
  if (!fullText || result.segments.length === 0) {
    throw new Error(
      'EMPTY_TRANSCRIPT: Speech recognition returned no spoken dialogue for this audio track.'
    );
  }

  for (const placeholder of KNOWN_PLACEHOLDER_SENTENCES) {
    if (
      fullText.includes(placeholder) ||
      result.segments.some((s) => s.text.trim() === placeholder)
    ) {
      throw new Error(
        'INVALID_TRANSCRIPT: Rejected placeholder instructional transcript that did not originate from the uploaded audio.'
      );
    }
  }

  let prevStart = -1;
  for (let i = 0; i < result.segments.length; i++) {
    const seg = result.segments[i];
    if (!seg.text.trim()) {
      throw new Error(`INVALID_TRANSCRIPT: Segment ${i + 1} contains empty text.`);
    }
    if (seg.startMs < 0 || seg.endMs <= seg.startMs) {
      throw new Error(
        `INVALID_TRANSCRIPT: Segment ${i + 1} has invalid timestamps (${seg.startMs}ms -> ${seg.endMs}ms).`
      );
    }
    if (seg.startMs < prevStart) {
      throw new Error(
        `INVALID_TRANSCRIPT: Segment ${i + 1} is out of chronological order.`
      );
    }
    prevStart = seg.startMs;
  }
}

async function transcribeWithOpenAiCompatibleEndpoint(params: {
  endpointUrl: string;
  apiKey: string;
  providerName: string;
  model: string;
  audioFilePath: string;
  language?: string;
  errorPrefix: string;
  externalSignal?: AbortSignal;
}): Promise<TranscriptionResult> {
  if (!fs.existsSync(params.audioFilePath)) {
    throw new Error(`FILE_NOT_FOUND: Extracted audio file not found.`);
  }

  const stat = fs.statSync(params.audioFilePath);
  if (stat.size === 0) {
    throw new Error('EMPTY_AUDIO_FILE: Extracted audio file is empty.');
  }
  if (stat.size > MAX_WHISPER_AUDIO_BYTES) {
    throw new Error(
      'AUDIO_TOO_LARGE: Extracted audio exceeds the 25MB speech-to-text upload limit. Select a shorter clip range.'
    );
  }

  const fileBuffer = fs.readFileSync(params.audioFilePath);
  const blob = new Blob([fileBuffer], { type: 'audio/mpeg' });

  const formData = new FormData();
  formData.append('file', blob, 'audio.mp3');
  formData.append('model', params.model);
  formData.append('response_format', 'verbose_json');
  formData.append('timestamp_granularities[]', 'word');
  formData.append('timestamp_granularities[]', 'segment');
  if (params.language) {
    formData.append('language', params.language);
  }

  const reqSignal = createTimeoutSignal(WHISPER_REQUEST_TIMEOUT_MS, params.externalSignal);
  try {
    const response = await fetch(params.endpointUrl, {
      method: 'POST',
      signal: reqSignal.signal,
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = redactSecrets((await response.text()).slice(0, 400));
      if (response.status === 429) {
        throw new Error(
          'ASR_RATE_LIMITED: Speech recognition provider rate limit reached. Please wait a moment and try again.'
        );
      }
      throw new Error(`${params.errorPrefix}: HTTP ${response.status}: ${errorText}`);
    }

    const data = (await response.json()) as VerboseAsrPayload;
    const segments = buildSentenceSegmentsFromAsr(data);

    const result: TranscriptionResult = {
      provider: params.providerName,
      model: params.model,
      language: data.language || params.language || 'en',
      durationMs: Math.round((data.duration || 0) * 1000),
      text: (data.text || segments.map((s) => s.text).join(' ')).trim(),
      segments,
    };

    validateTranscriptionResult(result);
    return result;
  } catch (err: unknown) {
    if (reqSignal.isTimedOut()) {
      throw new Error(`${params.errorPrefix}: Request timed out waiting for transcription provider.`);
    }
    throw err;
  } finally {
    reqSignal.cleanup();
  }
}

/**
 * Normalizes Gemini structured JSON segments into validated chronological SubtitleSegments.
 */
export function buildSentenceSegmentsFromGemini(
  payload: GeminiTranscriptPayload
): SubtitleSegment[] {
  const rawSegments = Array.isArray(payload.segments)
    ? payload.segments.filter(
        (s) =>
          s &&
          typeof s.text === 'string' &&
          s.text.trim().length > 0 &&
          typeof s.startSeconds === 'number' &&
          Number.isFinite(s.startSeconds) &&
          typeof s.endSeconds === 'number' &&
          Number.isFinite(s.endSeconds)
      )
    : [];

  const sorted = [...rawSegments].sort((a, b) => a.startSeconds - b.startSeconds);
  const result: SubtitleSegment[] = [];
  let prevStartMs = 0;

  for (const seg of sorted) {
    const cleanText = seg.text.trim();
    if (!cleanText || /^[\[(][^\]\)]+[\])]$/.test(cleanText)) {
      continue;
    }

    const startMs = Math.max(prevStartMs, Math.round(seg.startSeconds * 1000));
    const endMs = Math.max(startMs + 250, Math.round(seg.endSeconds * 1000));
    prevStartMs = startMs;

    result.push({
      id: `gemini-seg-${result.length}`,
      sentenceIndex: result.length,
      startMs,
      endMs,
      text: cleanText,
      ...(seg.speaker && seg.speaker.trim() ? { speaker: seg.speaker.trim() } : {}),
    });
  }

  return result;
}

/**
 * Google Gemini Primary ASR Provider
 * Uses Gemini multimodal audio understanding with strict structured JSON timestamps.
 */
export class GeminiAsrProvider implements ISpeechToTextProvider {
  public name = 'Google Gemini';
  public model: string;

  constructor(modelOverride?: string) {
    this.model = modelOverride || config.geminiModel || 'gemini-3-flash-preview';
  }

  public isConfigured(): boolean {
    return Boolean(config.geminiApiKey && config.geminiApiKey.trim().length > 0);
  }

  private async uploadToGeminiFilesApi(
    audioFilePath: string,
    externalSignal?: AbortSignal
  ): Promise<{ uri: string; name: string }> {
    const fileBuffer = fs.readFileSync(audioFilePath);
    const reqSignal = createTimeoutSignal(GEMINI_REQUEST_TIMEOUT_MS, externalSignal);

    try {
      const startRes = await fetch(
        'https://generativelanguage.googleapis.com/upload/v1beta/files',
        {
          method: 'POST',
          signal: reqSignal.signal,
          headers: {
            'x-goog-api-key': config.geminiApiKey,
            'X-Goog-Upload-Protocol': 'resumable',
            'X-Goog-Upload-Command': 'start',
            'X-Goog-Upload-Header-Content-Length': String(fileBuffer.length),
            'X-Goog-Upload-Header-Content-Type': 'audio/mpeg',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ file: { display_name: 'vocalearn_audio.mp3' } }),
        }
      );

      if (!startRes.ok) {
        const errText = redactSecrets((await startRes.text()).slice(0, 400));
        if (startRes.status === 429) {
          throw new Error(
            'GEMINI_RATE_LIMIT: Gemini upload is temporarily rate-limited. Please wait and retry.'
          );
        }
        throw new Error(`GEMINI_ASR_ERROR: Files API init failed (HTTP ${startRes.status}): ${errText}`);
      }

      const uploadUrl = startRes.headers.get('x-goog-upload-url');
      if (!uploadUrl) {
        throw new Error('GEMINI_ASR_ERROR: Missing Files API resumable upload URL.');
      }

      const uploadRes = await fetch(uploadUrl, {
        method: 'POST',
        signal: reqSignal.signal,
        headers: {
          'Content-Length': String(fileBuffer.length),
          'X-Goog-Upload-Offset': '0',
          'X-Goog-Upload-Command': 'upload, finalize',
        },
        body: fileBuffer,
      });

      if (!uploadRes.ok) {
        const errText = redactSecrets((await uploadRes.text()).slice(0, 400));
        throw new Error(`GEMINI_ASR_ERROR: Files API upload failed (HTTP ${uploadRes.status}): ${errText}`);
      }

      const uploadedJson = (await uploadRes.json()) as {
        file?: { uri?: string; name?: string };
      };
      if (!uploadedJson.file?.uri || !uploadedJson.file?.name) {
        throw new Error('GEMINI_ASR_ERROR: Files API returned incomplete file metadata.');
      }

      return { uri: uploadedJson.file.uri, name: uploadedJson.file.name };
    } catch (err: unknown) {
      if (reqSignal.isTimedOut()) {
        throw new Error('GEMINI_ASR_TIMEOUT: Gemini audio upload timed out.');
      }
      if (externalSignal?.aborted) {
        throw new Error('GEMINI_ASR_CANCELLED: Request cancelled by client.');
      }
      throw err;
    } finally {
      reqSignal.cleanup();
    }
  }

  private async deleteGeminiFile(fileName: string): Promise<void> {
    try {
      await fetch(`https://generativelanguage.googleapis.com/v1beta/${fileName}`, {
        method: 'DELETE',
        headers: {
          'x-goog-api-key': config.geminiApiKey,
        },
      });
    } catch {
      // Best-effort remote temp file cleanup
    }
  }

  public async transcribe(
    audioFilePath: string,
    language?: string,
    externalSignal?: AbortSignal
  ): Promise<TranscriptionResult> {
    if (!this.isConfigured()) {
      throw new Error(
        'GEMINI_API_KEY_MISSING: Gemini API key is not configured in server/.env.'
      );
    }

    if (!fs.existsSync(audioFilePath)) {
      throw new Error('FILE_NOT_FOUND: Extracted audio file not found.');
    }

    const stat = fs.statSync(audioFilePath);
    if (stat.size === 0) {
      throw new Error('EMPTY_AUDIO_FILE: Extracted audio file is empty.');
    }

    let uploadedFileName: string | null = null;

    try {
      const useInline = stat.size <= MAX_GEMINI_INLINE_BYTES;
      const audioPart = useInline
        ? {
            inlineData: {
              mimeType: 'audio/mpeg',
              data: fs.readFileSync(audioFilePath).toString('base64'),
            },
          }
        : await (async () => {
            const uploaded = await this.uploadToGeminiFilesApi(audioFilePath, externalSignal);
            uploadedFileName = uploaded.name;
            return {
              fileData: {
                mimeType: 'audio/mpeg',
                fileUri: uploaded.uri,
              },
            };
          })();

      const languageHint = language
        ? `Expected spoken language code: "${language}".`
        : 'Auto-detect the spoken language.';

      const instruction = [
        'You are a strict verbatim speech-to-text transcription system.',
        'Listen carefully to the entire audio recording and transcribe every spoken sentence word-for-word in chronological order.',
        languageHint,
        'Split the speech into natural, complete sentences or short conversational turns suitable for typing practice.',
        'Provide exact startSeconds and endSeconds decimal timestamps aligned with when those words are spoken in this audio file.',
        'If multiple distinct speakers are audible, include a concise speaker label (e.g. "Speaker 1", "Speaker 2").',
        'CRITICAL: Never invent, paraphrase, summarize, or hallucinate dialogue. Skip silent gaps and non-speech music. If there is no intelligible speech, return an empty segments array.',
      ].join(' ');

      // Cap fallback to configured primary + configured fallback (at most 2 models)
      const candidateModels = Array.from(
        new Set([this.model, config.geminiFallbackModel, ...GEMINI_FALLBACK_MODELS].filter(Boolean))
      ).slice(0, 2);

      let response: Response | null = null;
      let rawResponseText = '';
      let modelUsed = this.model;
      let lastErrorText = '';
      let lastStatus = 0;

      for (let attempt = 0; attempt < candidateModels.length; attempt++) {
        const candidateModel = candidateModels[attempt];
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          candidateModel
        )}:generateContent`;

        const attemptController = new AbortController();
        let timedOut = false;
        const timeoutHandle = setTimeout(() => {
          timedOut = true;
          attemptController.abort();
        }, GEMINI_REQUEST_TIMEOUT_MS);

        const onExternalAbort = () => attemptController.abort();
        if (externalSignal) {
          if (externalSignal.aborted) {
            clearTimeout(timeoutHandle);
            throw new Error('GEMINI_ASR_CANCELLED: Request cancelled by client.');
          }
          externalSignal.addEventListener('abort', onExternalAbort, { once: true });
        }

        const startIso = new Date().toISOString();
        const tStart = Date.now();
        console.log(
          `[Gemini ASR] Request start: time=${startIso} attempt=${attempt + 1}/${candidateModels.length} model=${candidateModel} endpoint=${endpoint} audioBytes=${stat.size} mode=${useInline ? 'inline' : 'filesApi'}`
        );

        const generationConfig: Record<string, unknown> = {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              language: { type: 'STRING' },
              durationSeconds: { type: 'NUMBER' },
              segments: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    startSeconds: { type: 'NUMBER' },
                    endSeconds: { type: 'NUMBER' },
                    speaker: { type: 'STRING' },
                    text: { type: 'STRING' },
                  },
                  required: ['startSeconds', 'endSeconds', 'text'],
                },
              },
            },
            required: ['language', 'segments'],
          },
        };

        if (!candidateModel.includes('lite')) {
          generationConfig.thinkingConfig = { thinkingBudget: 0 };
        }

        try {
          const attemptRes = await fetch(endpoint, {
            method: 'POST',
            signal: attemptController.signal,
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': config.geminiApiKey,
            },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [audioPart, { text: instruction }],
                },
              ],
              generationConfig,
            }),
          });

          const elapsedMs = Date.now() - tStart;
          const bodyText = await attemptRes.text();
          console.log(
            `[Gemini ASR] Response received: time=${new Date().toISOString()} model=${candidateModel} status=${attemptRes.status} elapsedMs=${elapsedMs} bodyBytes=${bodyText.length}`
          );

          if (attemptRes.ok) {
            response = attemptRes;
            rawResponseText = bodyText;
            modelUsed = candidateModel;
            break;
          }

          lastStatus = attemptRes.status;
          lastErrorText = redactSecrets(bodyText.slice(0, 400));
          console.warn(
            `[Gemini ASR] Error response (model=${candidateModel}, HTTP ${lastStatus}): ${lastErrorText}`
          );

          if (lastStatus !== 503 && lastStatus !== 429 && lastStatus !== 404) {
            break;
          }
        } catch (err: unknown) {
          const elapsedMs = Date.now() - tStart;
          if (timedOut) {
            console.error(
              `[Gemini ASR] Request timed out after ${elapsedMs}ms (limit=${GEMINI_REQUEST_TIMEOUT_MS}ms, model=${candidateModel})`
            );
            throw new Error(
              `GEMINI_ASR_TIMEOUT: Gemini transcription timed out after ${Math.round(
                GEMINI_REQUEST_TIMEOUT_MS / 1000
              )} seconds. Try selecting a shorter clip range.`
            );
          }
          if (externalSignal?.aborted) {
            throw new Error('GEMINI_ASR_CANCELLED: Request cancelled by client.');
          }
          const msg = redactSecrets(err instanceof Error ? err.message : String(err));
          throw new Error(`GEMINI_ASR_ERROR: Network failure calling Gemini API: ${msg}`);
        } finally {
          clearTimeout(timeoutHandle);
          if (externalSignal) {
            externalSignal.removeEventListener('abort', onExternalAbort);
          }
        }
      }

      if (!response) {
        if (lastStatus === 429) {
          throw new Error(
            'GEMINI_RATE_LIMIT: Gemini speech recognition is temporarily rate-limited. Please wait a moment and try again.'
          );
        }
        throw new Error(`GEMINI_ASR_ERROR: HTTP ${lastStatus}: ${lastErrorText}`);
      }

      const apiJson = JSON.parse(rawResponseText) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };

      const rawJsonText =
        apiJson.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || '')
          .join('')
          .trim() || '';

      if (!rawJsonText) {
        throw new Error('EMPTY_TRANSCRIPT: Gemini returned an empty response.');
      }

      let parsedPayload: GeminiTranscriptPayload;
      try {
        parsedPayload = JSON.parse(rawJsonText) as GeminiTranscriptPayload;
      } catch {
        throw new Error('GEMINI_ASR_ERROR: Failed to parse structured JSON transcript from Gemini.');
      }

      const segments = buildSentenceSegmentsFromGemini(parsedPayload);
      const lastEndMs = segments.length > 0 ? segments[segments.length - 1].endMs : 0;
      const durationMs =
        typeof parsedPayload.durationSeconds === 'number' && parsedPayload.durationSeconds > 0
          ? Math.round(parsedPayload.durationSeconds * 1000)
          : lastEndMs;

      const result: TranscriptionResult = {
        provider: this.name,
        model: modelUsed,
        language: parsedPayload.language || language || 'en',
        durationMs,
        text: segments.map((s) => s.text).join(' ').trim(),
        segments,
      };

      validateTranscriptionResult(result);
      return result;
    } finally {
      if (uploadedFileName) {
        await this.deleteGeminiFile(uploadedFileName);
      }
    }
  }
}

/**
 * OpenAI Whisper ASR Provider (whisper-1 with verbose_json word + segment timestamps)
 */
export class OpenAiWhisperProvider implements ISpeechToTextProvider {
  public name = 'OpenAI Whisper';
  public model = 'whisper-1';

  public isConfigured(): boolean {
    return Boolean(config.openaiApiKey && config.openaiApiKey.trim().length > 0);
  }

  public async transcribe(
    audioFilePath: string,
    language?: string,
    externalSignal?: AbortSignal
  ): Promise<TranscriptionResult> {
    if (!this.isConfigured()) {
      throw new Error(
        'OPENAI_API_KEY_MISSING: OpenAI API key is not configured on the server.'
      );
    }

    return transcribeWithOpenAiCompatibleEndpoint({
      endpointUrl: 'https://api.openai.com/v1/audio/transcriptions',
      apiKey: config.openaiApiKey,
      providerName: this.name,
      model: this.model,
      audioFilePath,
      language,
      errorPrefix: 'OPENAI_WHISPER_ERROR',
      externalSignal,
    });
  }
}

/**
 * Groq Whisper ASR Provider (whisper-large-v3 with verbose_json word + segment timestamps)
 */
export class GroqWhisperProvider implements ISpeechToTextProvider {
  public name = 'Groq Whisper-Large-v3';
  public model = 'whisper-large-v3';

  public isConfigured(): boolean {
    return Boolean(config.groqApiKey && config.groqApiKey.trim().length > 0);
  }

  public async transcribe(
    audioFilePath: string,
    language?: string,
    externalSignal?: AbortSignal
  ): Promise<TranscriptionResult> {
    if (!this.isConfigured()) {
      throw new Error(
        'GROQ_API_KEY_MISSING: Groq API key is not configured on the server.'
      );
    }

    return transcribeWithOpenAiCompatibleEndpoint({
      endpointUrl: 'https://api.groq.com/openai/v1/audio/transcriptions',
      apiKey: config.groqApiKey,
      providerName: this.name,
      model: this.model,
      audioFilePath,
      language,
      errorPrefix: 'GROQ_WHISPER_ERROR',
      externalSignal,
    });
  }
}

/**
 * Orchestrates real ASR providers only. Never masks missing credentials with fake transcripts.
 */
export class SpeechToTextService {
  private providers: ISpeechToTextProvider[];

  constructor(providersOverride?: ISpeechToTextProvider[]) {
    this.providers = providersOverride || [
      new GeminiAsrProvider(),
      new OpenAiWhisperProvider(),
      new GroqWhisperProvider(),
    ];
  }

  public isConfigured(): boolean {
    return this.getActiveProvider() !== null;
  }

  public getActiveProvider(): ISpeechToTextProvider | null {
    return this.providers.find((p) => p.isConfigured()) || null;
  }

  public async transcribe(
    audioFilePath: string,
    language?: string,
    externalSignal?: AbortSignal
  ): Promise<TranscriptionResult> {
    const provider = this.getActiveProvider();
    if (!provider) {
      throw new Error(
        'ASR_NOT_CONFIGURED: No real speech-to-text API key is configured on the server. Set GEMINI_API_KEY, OPENAI_API_KEY, or GROQ_API_KEY in server/.env and restart the backend.'
      );
    }
    return provider.transcribe(audioFilePath, language, externalSignal);
  }
}

export const speechToTextService = new SpeechToTextService();
