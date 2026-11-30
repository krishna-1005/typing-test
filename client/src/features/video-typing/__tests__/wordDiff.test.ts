import { describe, it, expect } from 'vitest';
import { computeWordDiff, normalizeWord, splitWords } from '../utils/wordDiff';

describe('WordDiff Utility', () => {
  it('normalizes punctuation and case properly', () => {
    expect(normalizeWord('Mountains?')).toBe('mountains');
    expect(normalizeWord('"Freedom!"')).toBe('freedom');
    expect(normalizeWord("don't")).toBe('dont');
  });

  it('splits words correctly and handles multiple whitespaces', () => {
    expect(splitWords('What   brings   you')).toEqual(['What', 'brings', 'you']);
    expect(splitWords('')).toEqual([]);
  });

  it('detects 100% exact match correctly', () => {
    const target = 'What brings you to the mountains?';
    const typed = 'What brings you to the mountains?';

    const diff = computeWordDiff(target, typed);
    expect(diff.isExactMatch).toBe(true);
    expect(diff.missingWords).toHaveLength(0);
    expect(diff.extraWords).toHaveLength(0);
    expect(diff.correctWordsCount).toBe(6);
  });

  it('identifies missing and extra words correctly', () => {
    const target = 'What brings you to the mountains?';
    const typed = 'What brings you to the fountain?';

    const diff = computeWordDiff(target, typed);
    expect(diff.isExactMatch).toBe(false);
    expect(diff.missingWords).toContain('mountains?');
    expect(diff.extraWords).toContain('fountain?');
    expect(diff.correctWordsCount).toBe(5);
  });

  it('identifies completely omitted words', () => {
    const target = 'We choose to go to the moon in this decade.';
    const typed = 'We choose to go to the moon.';

    const diff = computeWordDiff(target, typed);
    expect(diff.missingWords).toEqual(['in', 'this', 'decade.']);
    expect(diff.extraWords).toHaveLength(0);
  });

  it('handles empty typed text without crashing', () => {
    const target = 'Hello world';
    const diff = computeWordDiff(target, '');
    expect(diff.isExactMatch).toBe(false);
    expect(diff.missingWords).toEqual(['Hello', 'world']);
    expect(diff.extraWords).toHaveLength(0);
    expect(diff.correctWordsCount).toBe(0);
  });
});

