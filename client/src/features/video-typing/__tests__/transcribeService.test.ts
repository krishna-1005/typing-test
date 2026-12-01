import { describe, it, expect, vi, beforeEach } from 'vitest';
import { transcribeService } from '../services/transcribeService';

function createMockXhr(status: number, responseJson: unknown) {
  const mockXHR = {
    open: vi.fn(),
    send: vi.fn(function (this: any) {
      if (this.upload && this.upload.onprogress) {
        this.upload.onprogress({ lengthComputable: true, loaded: 50, total: 100 });
        this.upload.onprogress({ lengthComputable: true, loaded: 100, total: 100 });
      }
      this.status = status;
      this.responseText = JSON.stringify(responseJson);
      if (this.onload) {
        this.onload();
      }
    }),
    abort: vi.fn(),
    upload: {} as any,
    timeout: 0,
    status,
    responseText: '',
    onload: null as any,
    onerror: null as any,
    ontimeout: null as any,
  };

  return function MockXHRConstructor(this: any) {
    Object.assign(this, mockXHR);
    this.send = mockXHR.send.bind(this);
    return this;
  };
}

describe('TranscribeService: Client ASR & Two-Stage Video Upload', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('getStatus calls /api/transcribe/status and returns ASR config', async () => {
    const mockStatus = {
      success: true,
      asr: {
        configured: true,
        activeProvider: 'Google Gemini',
        model: 'gemini-3-flash-preview',
        isGeminiConfigured: true,
        isOpenAiConfigured: false,
        isGroqConfigured: false,
      },
      limits: {
        maxUploadSizeMb: 100,
        supportedFormats: ['MP4', 'WebM', 'MOV'],
      },
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockStatus,
    });

    const status = await transcribeService.getStatus();
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/transcribe/status');
    expect(status.asr.activeProvider).toBe('Google Gemini');
    expect(status.limits.maxUploadSizeMb).toBe(100);
  });

  it('runs extract then recognize and transitions to transcribing only after extraction succeeds', async () => {
    const mockFile = new File(['fake-video-bytes'], 'interview.mp4', { type: 'video/mp4' });

    const extractResponse = {
      success: true,
      videoId: 'video-123.mp4',
      videoUrl: '/api/transcribe/video/video-123.mp4',
      audioId: 'video-123_audio_1.mp3',
      title: 'Interview',
      durationMs: 71000,
      sourceDurationSeconds: 71,
    };

    const recognizeResponse = {
      success: true,
      videoId: 'video-123.mp4',
      videoUrl: '/api/transcribe/video/video-123.mp4',
      title: 'Interview',
      language: 'en',
      provider: 'Google Gemini',
      model: 'gemini-3-flash-preview',
      durationMs: 71000,
      rawText: 'Hello world this is test.',
      segments: [
        {
          id: 'gemini-seg-0',
          sentenceIndex: 0,
          startMs: 500,
          endMs: 3500,
          text: 'Hello world this is test.',
        },
      ],
    };

    const progressValues: number[] = [];
    const stages: string[] = [];

    (globalThis as any).XMLHttpRequest = createMockXhr(200, extractResponse);
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(recognizeResponse),
    });

    const { promise } = transcribeService.uploadAndTranscribe(mockFile, {
      title: 'Interview',
      language: 'en',
      onProgress: (p) => progressValues.push(p),
      onStageChange: (s) => stages.push(s),
    });

    const res = await promise;

    expect(progressValues).toEqual([50, 100]);
    expect(stages).toEqual(['uploading', 'extracting', 'transcribing']);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/transcribe/recognize',
      expect.objectContaining({ method: 'POST' })
    );
    expect(res.videoId).toBe('video-123.mp4');
    expect(res.segments).toHaveLength(1);
    expect(res.segments[0].text).toBe('Hello world this is test.');
  });

  it('stops at extraction stage when NO_AUDIO_STREAM occurs and never enters transcribing', async () => {
    const mockFile = new File(['fake-silent-video'], 'silent.mp4', { type: 'video/mp4' });
    const stages: string[] = [];

    (globalThis as any).XMLHttpRequest = createMockXhr(422, {
      success: false,
      error: 'NO_AUDIO_STREAM: The uploaded video does not contain an audio track.',
    });

    const { promise } = transcribeService.uploadAndTranscribe(mockFile, {
      onStageChange: (s) => stages.push(s),
    });

    await expect(promise).rejects.toThrow('No audio track was detected');
    expect(stages).not.toContain('transcribing');
  });

  it('handles ASR_NOT_CONFIGURED (503) explicitly instead of faking success', async () => {
    const mockFile = new File(['fake-video'], 'speech.mp4', { type: 'video/mp4' });

    (globalThis as any).XMLHttpRequest = createMockXhr(503, {
      success: false,
      code: 'ASR_NOT_CONFIGURED',
      error: 'ASR_NOT_CONFIGURED: Set GEMINI_API_KEY, OPENAI_API_KEY, or GROQ_API_KEY in server/.env.',
    });

    const { promise } = transcribeService.uploadAndTranscribe(mockFile);
    await expect(promise).rejects.toThrow('GEMINI_API_KEY, OPENAI_API_KEY, or GROQ_API_KEY');
  });

  it('surfaces GEMINI_ASR_TIMEOUT (504) during recognize stage clearly', async () => {
    const mockFile = new File(['fake-video'], 'speech.mp4', { type: 'video/mp4' });

    (globalThis as any).XMLHttpRequest = createMockXhr(200, {
      success: true,
      videoId: 'v.mp4',
      videoUrl: '/api/transcribe/video/v.mp4',
      audioId: 'a.mp3',
      title: 'Test',
      durationMs: 20000,
    });
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 504,
      statusText: 'Gateway Timeout',
      text: async () =>
        JSON.stringify({
          success: false,
          code: 'GEMINI_ASR_TIMEOUT',
          error: 'GEMINI_ASR_TIMEOUT: Gemini transcription timed out after 90 seconds.',
        }),
    });

    const { promise } = transcribeService.uploadAndTranscribe(mockFile);
    await expect(promise).rejects.toThrow('timed out after 90 seconds');
  });

  it('rejects hardcoded placeholder mock transcripts even if HTTP 200', async () => {
    const mockFile = new File(['fake-video'], 'speech.mp4', { type: 'video/mp4' });

    (globalThis as any).XMLHttpRequest = createMockXhr(200, {
      success: true,
      videoId: 'v.mp4',
      videoUrl: '/api/transcribe/video/v.mp4',
      audioId: 'a.mp3',
      title: 'Test',
      durationMs: 10000,
    });
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          success: true,
          videoId: 'v.mp4',
          videoUrl: '/api/transcribe/video/v.mp4',
          title: 'Test',
          language: 'en',
          provider: 'Mock',
          durationMs: 10000,
          rawText:
            'Welcome to this video learning session on English listening and typing practice.',
          segments: [
            {
              id: 'm-0',
              sentenceIndex: 0,
              startMs: 500,
              endMs: 5000,
              text: 'Welcome to this video learning session on English listening and typing practice.',
            },
          ],
        }),
    });

    const { promise } = transcribeService.uploadAndTranscribe(mockFile);
    await expect(promise).rejects.toThrow('placeholder mock transcript');
  });

  it('cleanup triggers DELETE request to /api/transcribe/cleanup/:videoId', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });

    await transcribeService.cleanup('video-123.mp4');
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/transcribe/cleanup/video-123.mp4', {
      method: 'DELETE',
    });
  });
});
