/**
 * VocaLearn — Backend Speech-to-Text (ASR) Service
 * Pluggable provider architecture supporting OpenAI Whisper, Groq Whisper, and Mock testing providers.
 */

import fs from 'fs';
import { config } from '../config/env';

export interface SubtitleSegment {
  id: string;
  sentenceIndex: number;
  startMs: number;
  endMs: number;
  text: string;
}

export interface TranscriptionResult {
  provider: string;
  language: string;
  durationMs: number;
  text: string;
  segments: SubtitleSegment[];
}

export interface ISpeechToTextProvider {
  name: string;
  isConfigured(): boolean;
  transcribe(audioFilePath: string, language?: string): Promise<TranscriptionResult>;
}

/**
 * OpenAI Whisper ASR Provider
 */
export class OpenAiWhisperProvider implements ISpeechToTextProvider {
  public name = 'OpenAI Whisper';

  public isConfigured(): boolean {
    return Boolean(config.openaiApiKey && config.openaiApiKey.trim().length > 0);
  }

  public async transcribe(audioFilePath: string, language?: string): Promise<TranscriptionResult> {
    if (!this.isConfigured()) {
      throw new Error('OPENAI_API_KEY_MISSING: OpenAI API key is not configured.');
    }

    const fileBuffer = fs.readFileSync(audioFilePath);
    const blob = new Blob([fileBuffer], { type: 'audio/mpeg' });

    const formData = new FormData();
    formData.append('file', blob, 'audio.mp3');
    formData.append('model', 'whisper-1');
    formData.append('response_format', 'verbose_json');
    if (language) {
      formData.append('language', language);
    }

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.openaiApiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OPENAI_WHISPER_ERROR: HTTP ${response.status}: ${errorText}`);
    }

    const data = (await response.json()) as {
      text: string;
      language?: string;
      duration?: number;
      segments?: Array<{ start: number; end: number; text: string }>;
    };

    const segments: SubtitleSegment[] = (data.segments || []).map((seg, idx) => ({
      id: `asr-seg-${idx}`,
      sentenceIndex: idx,
      startMs: Math.round(seg.start * 1000),
      endMs: Math.round(seg.end * 1000),
      text: seg.text.trim(),
    }));

    // If API returned text but no segments, create a single segment
    if (segments.length === 0 && data.text) {
      segments.push({
        id: 'asr-seg-0',
        sentenceIndex: 0,
        startMs: 0,
        endMs: Math.round((data.duration || 10) * 1000),
        text: data.text.trim(),
      });
    }

    return {
      provider: this.name,
      language: data.language || language || 'en',
      durationMs: Math.round((data.duration || 0) * 1000),
      text: data.text || '',
      segments,
    };
  }
}

/**
 * Groq Whisper ASR Provider (Ultra-fast Whisper-Large-v3)
 */
export class GroqWhisperProvider implements ISpeechToTextProvider {
  public name = 'Groq Whisper-Large-v3';

  public isConfigured(): boolean {
    return Boolean(config.groqApiKey && config.groqApiKey.trim().length > 0);
  }

  public async transcribe(audioFilePath: string, language?: string): Promise<TranscriptionResult> {
    if (!this.isConfigured()) {
      throw new Error('GROQ_API_KEY_MISSING: Groq API key is not configured.');
    }

    const fileBuffer = fs.readFileSync(audioFilePath);
    const blob = new Blob([fileBuffer], { type: 'audio/mpeg' });

    const formData = new FormData();
    formData.append('file', blob, 'audio.mp3');
    formData.append('model', 'whisper-large-v3');
    formData.append('response_format', 'verbose_json');
    if (language) {
      formData.append('language', language);
    }

    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.groqApiKey}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`GROQ_WHISPER_ERROR: HTTP ${response.status}: ${errorText}`);
    }

    const data = (await response.json()) as {
      text: string;
      language?: string;
      duration?: number;
      segments?: Array<{ start: number; end: number; text: string }>;
    };

    const segments: SubtitleSegment[] = (data.segments || []).map((seg, idx) => ({
      id: `asr-seg-${idx}`,
      sentenceIndex: idx,
      startMs: Math.round(seg.start * 1000),
      endMs: Math.round(seg.end * 1000),
      text: seg.text.trim(),
    }));

    return {
      provider: this.name,
      language: data.language || language || 'en',
      durationMs: Math.round((data.duration || 0) * 1000),
      text: data.text || '',
      segments,
    };
  }
}

/**
 * Local Deterministic Mock Whisper Provider
 * Used for automated testing and local developer environments without external cloud API credentials.
 */
export class LocalMockWhisperProvider implements ISpeechToTextProvider {
  public name = 'Local Mock/Test Whisper ASR';

  public isConfigured(): boolean {
    return true;
  }

  public async transcribe(audioFilePath: string, language = 'en'): Promise<TranscriptionResult> {
    if (!fs.existsSync(audioFilePath)) {
      throw new Error('FILE_NOT_FOUND: Audio file does not exist for transcription.');
    }

    // Realistic speech sentences with authentic timestamps for mock testing
    const sampleSentences = [
      'Welcome to this video learning session on English listening and typing practice.',
      'Active listening enables you to comprehend natural conversational rhythm and tone.',
      'Typing what you hear strengthens vocabulary retention and syntactic accuracy.',
      'Practice every sentence carefully to maximize both speed and precision.',
    ];

    const segmentDuration = 5000;
    const segments: SubtitleSegment[] = sampleSentences.map((sentence, idx) => ({
      id: `mock-seg-${idx}`,
      sentenceIndex: idx,
      startMs: idx * segmentDuration + 500,
      endMs: (idx + 1) * segmentDuration,
      text: sentence,
    }));

    return {
      provider: this.name,
      language,
      durationMs: sampleSentences.length * segmentDuration,
      text: sampleSentences.join(' '),
      segments,
    };
  }
}

/**
 * Orchestrates available ASR providers
 */
export class SpeechToTextService {
  private providers: ISpeechToTextProvider[];

  constructor() {
    this.providers = [
      new OpenAiWhisperProvider(),
      new GroqWhisperProvider(),
      new LocalMockWhisperProvider(),
    ];
  }

  public getActiveProvider(): ISpeechToTextProvider {
    const configured = this.providers.find((p) => p.isConfigured() && p.name !== 'Local Mock/Test Whisper ASR');
    return configured || this.providers[this.providers.length - 1];
  }

  public async transcribe(audioFilePath: string, language?: string): Promise<TranscriptionResult> {
    const provider = this.getActiveProvider();
    return provider.transcribe(audioFilePath, language);
  }
}

export const speechToTextService = new SpeechToTextService();

