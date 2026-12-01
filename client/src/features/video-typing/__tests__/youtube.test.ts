import { describe, it, expect } from 'vitest';
import {
  extractYouTubeVideoId,
  getYouTubeErrorMessage,
} from '../utils/youtube';

describe('YouTube IFrame Helper Suite', () => {
  it('extracts 11-character video IDs from watch, short, embed, and raw ID inputs', () => {
    expect(extractYouTubeVideoId('fMJmmtqeIO0')).toBe('fMJmmtqeIO0');
    expect(
      extractYouTubeVideoId('https://www.youtube.com/watch?v=LUaZmrnIjRc')
    ).toBe('LUaZmrnIjRc');
    expect(extractYouTubeVideoId('https://youtu.be/Ksc2AQ3mRH4')).toBe(
      'Ksc2AQ3mRH4'
    );
    expect(
      extractYouTubeVideoId('https://www.youtube.com/embed/W9p7bUYsGF8?start=10')
    ).toBe('W9p7bUYsGF8');
  });

  it('rejects non-YouTube URLs and malformed IDs safely', () => {
    expect(extractYouTubeVideoId('')).toBeNull();
    expect(extractYouTubeVideoId(null)).toBeNull();
    expect(
      extractYouTubeVideoId('https://archive.org/download/example/video.mp4')
    ).toBeNull();
    expect(extractYouTubeVideoId('https://example.com/watch?v=short')).toBeNull();
  });

  it('returns clear messages for YouTube embed and availability error codes', () => {
    expect(getYouTubeErrorMessage(101)).toContain('disabled embedded playback');
    expect(getYouTubeErrorMessage(150)).toContain('disabled embedded playback');
    expect(getYouTubeErrorMessage(153)).toContain('disabled embedded playback');
    expect(getYouTubeErrorMessage(100)).toContain('removed or marked private');
  });
});

