import { describe, it, expect, vi, beforeEach } from 'vitest';
import { transcribeService } from '../services/transcribeService';

describe('TranscribeService: Client ASR & Video Upload', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('getStatus calls /api/transcribe/status and returns ASR config', async () => {
    const mockStatus = {
      success: true,
      asr: {
        activeProvider: 'Groq Whisper-Large-v3',
        isOpenAiConfigured: true,
        isGroqConfigured: true,
      },
      limits: {
        maxUploadSizeMb: 150,
        supportedFormats: ['MP4', 'WebM', 'MOV'],
      },
    };

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockStatus,
    });

    const status = await transcribeService.getStatus();
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/transcribe/status');
    expect(status.asr.activeProvider).toBe('Groq Whisper-Large-v3');
    expect(status.limits.maxUploadSizeMb).toBe(150);
  });

  it('uploadAndTranscribe reports progress and resolves with transcribed segments', async () => {
    const mockFile = new File(['fake-video-bytes'], 'interview.mp4', { type: 'video/mp4' });

    const mockResponse = {
      success: true,
      videoId: 'video-123.mp4',
      videoUrl: '/api/transcribe/video/video-123.mp4',
      title: 'Interview',
      language: 'en',
      provider: 'OpenAI Whisper',
      durationMs: 12000,
      rawText: 'Hello world this is test.',
      segments: [
        {
          id: 'asr-seg-0',
          sentenceIndex: 0,
          startMs: 500,
          endMs: 3500,
          text: 'Hello world this is test.',
        },
      ],
    };

    const progressValues: number[] = [];
    const stages: string[] = [];

    // Mock XMLHttpRequest
    const mockXHR = {
      open: vi.fn(),
      send: vi.fn(function (this: any) {
        // Trigger onprogress
        if (this.upload && this.upload.onprogress) {
          this.upload.onprogress({ lengthComputable: true, loaded: 50, total: 100 });
          this.upload.onprogress({ lengthComputable: true, loaded: 100, total: 100 });
        }
        // Trigger onload
        this.status = 200;
        this.responseText = JSON.stringify(mockResponse);
        if (this.onload) {
          this.onload();
        }
      }),
      abort: vi.fn(),
      upload: {} as any,
      status: 200,
      responseText: '',
      onload: null as any,
      onerror: null as any,
    };

    function MockXHRConstructor(this: any) {
      Object.assign(this, mockXHR);
      this.send = mockXHR.send.bind(this);
      return this;
    }

    (globalThis as any).XMLHttpRequest = MockXHRConstructor;

    const { promise } = transcribeService.uploadAndTranscribe(mockFile, {
      title: 'Interview',
      language: 'en',
      onProgress: (p) => progressValues.push(p),
      onStageChange: (s) => stages.push(s),
    });

    const res = await promise;

    expect(progressValues).toContain(50);
    expect(progressValues).toContain(100);
    expect(stages).toContain('uploading');
    expect(stages).toContain('extracting');
    expect(res.videoId).toBe('video-123.mp4');
    expect(res.segments).toHaveLength(1);
    expect(res.segments[0].text).toBe('Hello world this is test.');
  });

  it('handles NO_AUDIO_STREAM error gracefully with friendly message', async () => {
    const mockFile = new File(['fake-silent-video'], 'silent.mp4', { type: 'video/mp4' });

    const mockXHR = {
      open: vi.fn(),
      send: vi.fn(function (this: any) {
        this.status = 422;
        this.responseText = JSON.stringify({
          success: false,
          error: 'NO_AUDIO_STREAM: The uploaded video does not contain an audio track.',
        });
        if (this.onload) {
          this.onload();
        }
      }),
      abort: vi.fn(),
      upload: {} as any,
      status: 422,
      responseText: '',
      onload: null as any,
    };

    function MockXHRConstructor(this: any) {
      Object.assign(this, mockXHR);
      this.send = mockXHR.send.bind(this);
      return this;
    }

    (globalThis as any).XMLHttpRequest = MockXHRConstructor;

    const { promise } = transcribeService.uploadAndTranscribe(mockFile);

    await expect(promise).rejects.toThrow('No audio track was detected');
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
