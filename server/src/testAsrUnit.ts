/**
 * VocaLearn — Backend ASR & FFmpeg Unit Verification Script
 * Verifies word-to-sentence timestamp segmentation, placeholder rejection,
 * real audio extraction from an actual uploaded dialogue video, and explicit
 * missing-credential behavior without hitting paid cloud endpoints.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  buildSentenceSegmentsFromAsr,
  validateTranscriptionResult,
  SpeechToTextService,
  GeminiAsrProvider,
  OpenAiWhisperProvider,
  GroqWhisperProvider,
  buildSentenceSegmentsFromGemini,
  KNOWN_PLACEHOLDER_SENTENCES,
  type ISpeechToTextProvider,
} from './services/speechToTextService';
import {
  audioExtractionService,
  splitTextIntoPhraseClauses,
  alignSegmentsWithAcousticFrames,
} from './services/audioExtractionService';
import { config } from './config/env';

async function runUnitChecks() {
  console.log('--- Running Backend ASR & Audio Extraction Unit Checks ---');

  // 1. Word-level timestamps -> sentence-level segments
  const wordPayload = {
    text: 'Hello everyone. Welcome back to the studio! How are you feeling today?',
    language: 'en',
    duration: 9.4,
    words: [
      { word: 'Hello', start: 0.42, end: 0.85 },
      { word: 'everyone.', start: 0.88, end: 1.45 },
      { word: 'Welcome', start: 2.1, end: 2.55 },
      { word: 'back', start: 2.58, end: 2.82 },
      { word: 'to', start: 2.85, end: 2.98 },
      { word: 'the', start: 3.0, end: 3.12 },
      { word: 'studio!', start: 3.15, end: 3.8 },
      { word: 'How', start: 5.2, end: 5.45 },
      { word: 'are', start: 5.48, end: 5.65 },
      { word: 'you', start: 5.68, end: 5.85 },
      { word: 'feeling', start: 5.88, end: 6.32 },
      { word: 'today?', start: 6.35, end: 7.05 },
    ],
  };

  const sentences = buildSentenceSegmentsFromAsr(wordPayload);
  assert.strictEqual(sentences.length, 3, 'Should produce exactly 3 sentences from word boundaries');
  assert.strictEqual(sentences[0].text, 'Hello everyone.');
  assert.strictEqual(sentences[0].startMs, 420);
  assert.strictEqual(sentences[0].endMs, 1450);
  assert.strictEqual(sentences[1].text, 'Welcome back to the studio!');
  assert.strictEqual(sentences[1].startMs, 2100);
  assert.strictEqual(sentences[1].endMs, 3800);
  assert.strictEqual(sentences[2].text, 'How are you feeling today?');
  assert.strictEqual(sentences[2].startMs, 5200);
  assert.strictEqual(sentences[2].endMs, 7050);
  console.log('PASS: Word-to-sentence timestamp segmentation preserved real ASR timings.');

  // 2. Placeholder & empty transcript rejection
  assert.throws(() => {
    validateTranscriptionResult({
      provider: 'Test',
      model: 'whisper-1',
      language: 'en',
      durationMs: 20000,
      text: KNOWN_PLACEHOLDER_SENTENCES.join(' '),
      segments: KNOWN_PLACEHOLDER_SENTENCES.map((text, idx) => ({
        id: `seg-${idx}`,
        sentenceIndex: idx,
        startMs: idx * 5000 + 500,
        endMs: (idx + 1) * 5000,
        text,
      })),
    });
  }, /INVALID_TRANSCRIPT/);

  assert.throws(() => {
    validateTranscriptionResult({
      provider: 'Test',
      model: 'whisper-1',
      language: 'en',
      durationMs: 5000,
      text: '',
      segments: [],
    });
  }, /EMPTY_TRANSCRIPT/);
  console.log('PASS: Placeholder and empty transcripts rejected cleanly.');

  // 3. Missing credentials must throw ASR_NOT_CONFIGURED (never mock)
  const unconfiguredService = new SpeechToTextService([
    {
      name: 'Disabled OpenAI',
      model: 'whisper-1',
      isConfigured: () => false,
      transcribe: async () => {
        throw new Error('Should not be called');
      },
    } satisfies ISpeechToTextProvider,
  ]);
  assert.strictEqual(unconfiguredService.isConfigured(), false);
  await assert.rejects(
    () => unconfiguredService.transcribe('fake.mp3', 'en'),
    /ASR_NOT_CONFIGURED/
  );
  console.log('PASS: Missing API keys throw explicit ASR_NOT_CONFIGURED.');

  // 4. Real uploaded dialogue video extraction check (using user-uploaded 71s video in temp_uploads)
  const realUploadedVideo = path.resolve(
    process.cwd(),
    'temp_uploads',
    'video-1796058033124-655512144.mp4'
  );
  if (fs.existsSync(realUploadedVideo)) {
    const extraction = await audioExtractionService.extractAudio(realUploadedVideo, undefined, {
      startSec: 2,
      endSec: 20,
    });
    assert.strictEqual(extraction.hasAudio, true);
    assert.ok(fs.existsSync(extraction.audioPath), 'Extracted MP3 should exist');
    const mp3Size = fs.statSync(extraction.audioPath).size;
    assert.ok(mp3Size > 10000, `Extracted MP3 should be > 10KB, got ${mp3Size}`);
    assert.ok(
      extraction.maxVolumeDb !== null && extraction.maxVolumeDb > -30,
      `Audio should be clearly audible, got maxVolumeDb=${extraction.maxVolumeDb}`
    );
    fs.unlinkSync(extraction.audioPath);
    console.log(
      `PASS: Extracted real 18s audio clip (${Math.round(mp3Size / 1024)}KB, max=${extraction.maxVolumeDb}dB, mean=${extraction.meanVolumeDb}dB) from uploaded video.`
    );
  } else {
    console.log('INFO: Real temp_uploads sample not found; skipping sample extraction check.');
  }

  // 5. Verify GeminiAsrProvider, OpenAiWhisperProvider & GroqWhisperProvider request/parsing
  const geminiParsed = buildSentenceSegmentsFromGemini({
    language: 'en',
    durationSeconds: 7.2,
    segments: [
      { startSeconds: 0.35, endSeconds: 3.1, speaker: 'Speaker 1', text: 'Did you check the weather today?' },
      { startSeconds: 3.45, endSeconds: 6.8, speaker: 'Speaker 2', text: 'Yes, it should clear up before noon.' },
    ],
  });
  assert.strictEqual(geminiParsed.length, 2);
  assert.strictEqual(geminiParsed[0].startMs, 350);
  assert.strictEqual(geminiParsed[0].speaker, 'Speaker 1');
  assert.strictEqual(geminiParsed[1].endMs, 6800);

  const tempAudioPath = path.resolve(process.cwd(), 'temp_uploads', 'unit_test_audio.mp3');
  fs.mkdirSync(path.dirname(tempAudioPath), { recursive: true });
  fs.writeFileSync(tempAudioPath, Buffer.from('ID3-fake-mp3-bytes'));
  const originalFetch = globalThis.fetch;
  const mutableConfig = config as unknown as {
    geminiApiKey: string;
    openaiApiKey: string;
    groqApiKey: string;
  };
  const prevGemini = mutableConfig.geminiApiKey;
  const prevOpenAi = mutableConfig.openaiApiKey;
  const prevGroq = mutableConfig.groqApiKey;

  try {
    let capturedUrl = '';
    let capturedModel = '';
    let capturedFormat = '';
    let capturedGranularities: string[] = [];

    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(input);
      if (capturedUrl.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        language: 'en',
                        durationSeconds: 4.5,
                        segments: [
                          {
                            startSeconds: 0.3,
                            endSeconds: 2.1,
                            speaker: 'Speaker 1',
                            text: 'Could you hand me that notebook?',
                          },
                          {
                            startSeconds: 2.4,
                            endSeconds: 4.1,
                            speaker: 'Speaker 2',
                            text: 'Sure, here you go.',
                          },
                        ],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const body = init?.body as FormData;
      capturedModel = String(body.get('model'));
      capturedFormat = String(body.get('response_format'));
      capturedGranularities = body.getAll('timestamp_granularities[]').map(String);

      return new Response(
        JSON.stringify({
          text: 'Could you hand me that notebook? Sure, here you go.',
          language: 'en',
          duration: 4.8,
          words: [
            { word: 'Could', start: 0.2, end: 0.45 },
            { word: 'you', start: 0.46, end: 0.6 },
            { word: 'hand', start: 0.62, end: 0.88 },
            { word: 'me', start: 0.9, end: 1.05 },
            { word: 'that', start: 1.08, end: 1.3 },
            { word: 'notebook?', start: 1.32, end: 1.95 },
            { word: 'Sure,', start: 2.6, end: 2.95 },
            { word: 'here', start: 3.0, end: 3.22 },
            { word: 'you', start: 3.25, end: 3.4 },
            { word: 'go.', start: 3.42, end: 3.9 },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    mutableConfig.geminiApiKey = 'gemini-test-only-in-memory';
    const gemini = new GeminiAsrProvider('gemini-3-flash-preview');
    const resGemini = await gemini.transcribe(tempAudioPath, 'en');
    assert.ok(capturedUrl.includes('models/gemini-3-flash-preview:generateContent'));
    assert.strictEqual(resGemini.provider, 'Google Gemini');
    assert.strictEqual(resGemini.segments.length, 2);
    assert.strictEqual(resGemini.segments[0].speaker, 'Speaker 1');

    // Verify SpeechToTextService selects Gemini as primary provider when configured
    const serviceWithAll = new SpeechToTextService([
      gemini,
      new OpenAiWhisperProvider(),
      new GroqWhisperProvider(),
    ]);
    assert.strictEqual(serviceWithAll.getActiveProvider()?.name, 'Google Gemini');

    mutableConfig.openaiApiKey = 'sk-test-only-in-memory';
    const openai = new OpenAiWhisperProvider();
    const resOpenAi = await openai.transcribe(tempAudioPath, 'en');
    assert.strictEqual(capturedUrl, 'https://api.openai.com/v1/audio/transcriptions');
    assert.strictEqual(capturedModel, 'whisper-1');
    assert.strictEqual(capturedFormat, 'verbose_json');
    assert.deepStrictEqual(capturedGranularities, ['word', 'segment']);
    assert.strictEqual(resOpenAi.segments.length, 2);
    assert.strictEqual(resOpenAi.segments[0].text, 'Could you hand me that notebook?');
    assert.strictEqual(resOpenAi.segments[1].text, 'Sure, here you go.');

    mutableConfig.groqApiKey = 'gsk-test-only-in-memory';
    const groq = new GroqWhisperProvider();
    const resGroq = await groq.transcribe(tempAudioPath, 'en');
    assert.strictEqual(capturedUrl, 'https://api.groq.com/openai/v1/audio/transcriptions');
    assert.strictEqual(capturedModel, 'whisper-large-v3');
    assert.strictEqual(resGroq.segments.length, 2);
    console.log('PASS: GeminiAsrProvider (primary), OpenAiWhisperProvider & GroqWhisperProvider verified.');
  } finally {
    mutableConfig.geminiApiKey = prevGemini;
    mutableConfig.openaiApiKey = prevOpenAi;
    mutableConfig.groqApiKey = prevGroq;
    globalThis.fetch = originalFetch;
    if (fs.existsSync(tempAudioPath)) fs.unlinkSync(tempAudioPath);
  }

  // Verify phrase-clause splitter and acoustic speech-burst alignment
  const multiClause = 'Previously on Peter screws the pooch, I tell you to stay away from this.';
  const splitClauses = splitTextIntoPhraseClauses(multiClause);
  assert.deepStrictEqual(splitClauses, [
    'Previously on Peter screws the pooch,',
    'I tell you to stay away from this.',
  ]);
  const introClause =
    'Instead, you hacked a multi-million dollar suit so you could sneak around behind my back';
  assert.deepStrictEqual(splitTextIntoPhraseClauses(introClause), [introClause]);

  // Build synthetic 25ms RMS dB timeline: speech 8.0-10.85s, pause 10.85-11.25s, speech 11.25-13.10s, pause 13.10-13.45s, speech 13.45-18.50s
  const totalMs = 20000;
  const frameMs = 25;
  const framesDb = new Array<number>(totalMs / frameMs).fill(-38);
  const fillSpeech = (fromMs: number, toMs: number, db = -20) => {
    for (let t = fromMs; t < toMs; t += frameMs) {
      const idx = Math.floor(t / frameMs);
      if (idx >= 0 && idx < framesDb.length) framesDb[idx] = db;
    }
  };
  fillSpeech(8200, 10850);
  fillSpeech(11250, 13100);
  fillSpeech(13450, 18500);

  const aligned = alignSegmentsWithAcousticFrames(framesDb, frameMs, 0, [
    { id: 'seg-0', sentenceIndex: 0, startMs: 8000, endMs: 11000, text: multiClause },
    { id: 'seg-1', sentenceIndex: 1, startMs: 11000, endMs: 15000, text: introClause },
  ]);
  assert.strictEqual(aligned.length, 3);
  assert.strictEqual(aligned[0].text, 'Previously on Peter screws the pooch,');
  assert.strictEqual(aligned[1].text, 'I tell you to stay away from this.');
  assert.strictEqual(aligned[2].text, introClause);
  assert.ok(aligned[0].id !== aligned[1].id && aligned[1].id !== aligned[2].id);
  assert.ok((aligned[0].playbackEndMs ?? 0) >= 10950 && (aligned[0].playbackEndMs ?? 0) <= 11220);
  assert.ok(aligned[1].startMs >= 11100 && (aligned[1].playbackEndMs ?? 0) >= 13180);
  assert.ok(aligned[2].startMs >= 13300 && (aligned[2].playbackEndMs ?? 0) >= 18550);

  // Verify word-timestamp clause-pause split
  const wordSplit = buildSentenceSegmentsFromAsr({
    text: multiClause,
    words: [
      { word: 'Previously', start: 8.4, end: 8.8 },
      { word: 'on', start: 8.8, end: 9.0 },
      { word: 'Peter', start: 9.0, end: 9.4 },
      { word: 'screws', start: 9.4, end: 9.8 },
      { word: 'the', start: 9.8, end: 10.0 },
      { word: 'pooch,', start: 10.0, end: 10.8 },
      { word: 'I', start: 11.25, end: 11.4 },
      { word: 'tell', start: 11.4, end: 11.7 },
      { word: 'you', start: 11.7, end: 11.9 },
      { word: 'to', start: 11.9, end: 12.1 },
      { word: 'stay', start: 12.1, end: 12.4 },
      { word: 'away', start: 12.4, end: 12.7 },
      { word: 'from', start: 12.7, end: 12.9 },
      { word: 'this.', start: 12.9, end: 13.1 },
    ],
  });
  assert.strictEqual(wordSplit.length, 2);
  assert.strictEqual(wordSplit[0].text, 'Previously on Peter screws the pooch,');
  assert.strictEqual(wordSplit[1].text, 'I tell you to stay away from this.');
  assert.strictEqual(wordSplit[0].confidence, 0.95);
  assert.strictEqual(wordSplit[0].needsReview, false);

  // Verify confidence & needsReview flagging when dynamic contrast is too low (constant music/ambience)
  const flatFrames = new Array<number>(400).fill(-25);
  const uncertain = alignSegmentsWithAcousticFrames(flatFrames, 25, 0, [
    { id: 'uncertain-0', sentenceIndex: 0, startMs: 0, endMs: 3000, text: multiClause },
  ]);
  assert.strictEqual(uncertain.length, 1); // does NOT split silently when acoustic contrast is poor
  assert.strictEqual(uncertain[0].needsReview, true);
  assert.ok((uncertain[0].confidence ?? 1) < 0.6);
  console.log('PASS: Acoustic phrase splitting, alignment & word-clause pause splitting verified.');

  console.log('\nAll Backend ASR & Audio Extraction Unit Checks Passed!');
}

runUnitChecks().catch((err) => {
  console.error('Unit checks failed:', err);
  process.exit(1);
});
