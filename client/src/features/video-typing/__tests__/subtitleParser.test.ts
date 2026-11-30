import { describe, it, expect } from 'vitest';
import {
  parseTimestampToMs,
  cleanSubtitleText,
  parseSrtOrVtt,
  parseManualTranscript,
  formatMsToTimestamp,
  exportToSrt,
  exportToVtt,
} from '../utils/subtitleParser';

describe('Subtitle Parser: Timestamp & Text Helpers', () => {
  it('parses standard HH:MM:SS,mmm into milliseconds', () => {
    expect(parseTimestampToMs('00:00:05,250')).toBe(5250);
    expect(parseTimestampToMs('00:01:30,000')).toBe(90000);
    expect(parseTimestampToMs('01:00:00,000')).toBe(3600000);
  });

  it('parses WebVTT HH:MM:SS.mmm and MM:SS.mmm into milliseconds', () => {
    expect(parseTimestampToMs('00:00:10.500')).toBe(10500);
    expect(parseTimestampToMs('02:15.800')).toBe(135800);
  });

  it('cleans tags and normalizes whitespace', () => {
    const raw = 'this<00:00:14.639><c> is</c> <b>the</b> sentence.';
    expect(cleanSubtitleText(raw)).toBe('this is the sentence.');
  });
});

describe('Subtitle Parser: SRT & WebVTT Parsing', () => {
  it('parses standard SRT format with line breaks and numeric indices', () => {
    const srtContent = `
1
00:00:01,000 --> 00:00:04,500
Hello, and welcome to the English practice lesson.

2
00:00:05,000 --> 00:00:09,000
Please listen carefully to the speaker in the video.
`;

    const segments = parseSrtOrVtt(srtContent, 'test-lesson');
    expect(segments).toHaveLength(2);

    expect(segments[0].sentenceIndex).toBe(0);
    expect(segments[0].startMs).toBe(1000);
    expect(segments[0].endMs).toBe(4500);
    expect(segments[0].text).toBe('Hello, and welcome to the English practice lesson.');

    expect(segments[1].sentenceIndex).toBe(1);
    expect(segments[1].startMs).toBe(5000);
    expect(segments[1].endMs).toBe(9000);
    expect(segments[1].text).toBe('Please listen carefully to the speaker in the video.');
  });

  it('parses WebVTT format with headers and cue positioning tags', () => {
    const vttContent = `WEBVTT
Kind: captions
Language: en

00:00:14.400 --> 00:00:19.269 align:start position:0%
this is the commander of Apollo 11.

00:00:19.279 --> 00:00:22.950 align:start position:0%
A hundred years ago on the 16th of July.
`;

    const segments = parseSrtOrVtt(vttContent, 'vtt-test');
    expect(segments).toHaveLength(2);
    expect(segments[0].startMs).toBe(14400);
    expect(segments[0].endMs).toBe(19269);
    expect(segments[0].text).toBe('this is the commander of Apollo 11.');

    expect(segments[1].startMs).toBe(19279);
    expect(segments[1].endMs).toBe(22950);
    expect(segments[1].text).toBe('A hundred years ago on the 16th of July.');
  });

  it('safely ignores standalone music/applause placeholders like [Applause]', () => {
    const vttContent = `WEBVTT

00:00:10.050 --> 00:00:14.390
[Applause]

00:00:14.400 --> 00:00:19.269
We choose to go to the moon.
`;

    const segments = parseSrtOrVtt(vttContent, 'speech-test');
    expect(segments).toHaveLength(1);
    expect(segments[0].text).toBe('We choose to go to the moon.');
  });

  it('handles empty or malformed input without throwing', () => {
    expect(parseSrtOrVtt('')).toEqual([]);
    expect(parseSrtOrVtt('Random invalid content with no timestamps')).toEqual([]);
  });
});

describe('Subtitle Parser: Manual Transcript Splitting', () => {
  it('splits multiline text and calculates proportional timestamps', () => {
    const rawText = `First sentence of the speech.
Second sentence follows here.
Third sentence concludes the lesson.`;

    const segments = parseManualTranscript(rawText, 30000, 'manual-test');
    expect(segments).toHaveLength(3);
    expect(segments[0].text).toBe('First sentence of the speech.');
    expect(segments[1].text).toBe('Second sentence follows here.');
    expect(segments[2].text).toBe('Third sentence concludes the lesson.');

    expect(segments[0].startMs).toBe(0);
    expect(segments[1].startMs).toBeGreaterThan(segments[0].startMs);
    expect(segments[2].startMs).toBeGreaterThan(segments[1].startMs);
  });
});

describe('Subtitle Parser: Export Helpers', () => {
  const sampleSegments = [
    {
      id: 'seg-0',
      sentenceIndex: 0,
      startMs: 1500,
      endMs: 4200,
      text: 'First test sentence for subtitle export.',
    },
    {
      id: 'seg-1',
      sentenceIndex: 1,
      startMs: 4500,
      endMs: 8900,
      text: 'Second test sentence with accurate timestamps.',
    },
  ];

  it('formats milliseconds to SRT comma and VTT dot timestamp strings', () => {
    expect(formatMsToTimestamp(3661234, ',')).toBe('01:01:01,234');
    expect(formatMsToTimestamp(3661234, '.')).toBe('01:01:01.234');
    expect(formatMsToTimestamp(0)).toBe('00:00:00.000');
  });

  it('generates valid SRT formatted output', () => {
    const srt = exportToSrt(sampleSegments);
    expect(srt).toContain('1\n00:00:01,500 --> 00:00:04,200\nFirst test sentence for subtitle export.');
    expect(srt).toContain('2\n00:00:04,500 --> 00:00:08,900\nSecond test sentence with accurate timestamps.');
  });

  it('generates valid WebVTT formatted output', () => {
    const vtt = exportToVtt(sampleSegments);
    expect(vtt.startsWith('WEBVTT\n\n')).toBe(true);
    expect(vtt).toContain('00:00:01.500 --> 00:00:04.200\nFirst test sentence for subtitle export.');
    expect(vtt).toContain('00:00:04.500 --> 00:00:08.900\nSecond test sentence with accurate timestamps.');
  });
});


