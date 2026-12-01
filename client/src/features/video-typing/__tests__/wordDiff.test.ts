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

  it('treats case, missing/extra punctuation, and multiple spaces as exact flexible matches while keeping target intact', () => {
    const target = 'Hey! How are you doing today?';
    const acceptedInputs = [
      'hey how are you doing today',
      'Hey how are you doing today',
      'HEY! HOW ARE YOU DOING TODAY?',
      'Hey! How are you doing today?',
      '  hey!!   how   are   you doing   today?! ',
    ];

    for (const typed of acceptedInputs) {
      const diff = computeWordDiff(target, typed);
      expect(diff.isExactMatch).toBe(true);
      expect(diff.missingWords).toHaveLength(0);
      expect(diff.extraWords).toHaveLength(0);
      expect(diff.correctWordsCount).toBe(6);
    }

    expect(target).toBe('Hey! How are you doing today?');
  });

  it('rejects spelling mistakes, missing/extra words, and word order changes in word diff', () => {
    const target = 'Hey! How are you doing today?';

    expect(computeWordDiff(target, 'hey how are yuo doing today').isExactMatch).toBe(false);
    expect(computeWordDiff(target, 'hey how are doing today').isExactMatch).toBe(false);
    expect(computeWordDiff(target, 'hey how are you really doing today').isExactMatch).toBe(false);
    expect(computeWordDiff(target, 'hey how you are doing today').isExactMatch).toBe(false);
    expect(computeWordDiff(target, '').isExactMatch).toBe(false);
  });

  it('verifies all regression table word-diff cases for casing, punctuation, spelling, and word order', () => {
    expect(computeWordDiff('Hello World', 'hello world').isExactMatch).toBe(true);
    expect(computeWordDiff("Don't worry!", 'dont worry').isExactMatch).toBe(true);
    expect(computeWordDiff('How are you?', 'how are you').isExactMatch).toBe(true);
    expect(computeWordDiff('I am ready.', 'i am ready').isExactMatch).toBe(true);

    const spellingDiff = computeWordDiff('Beautiful morning', 'Beautifull morning');
    expect(spellingDiff.isExactMatch).toBe(false);
    expect(spellingDiff.missingWords).toEqual(['Beautiful']);
    expect(spellingDiff.extraWords).toEqual(['Beautifull']);

    const orderDiff = computeWordDiff('I like English', 'I English like');
    expect(orderDiff.isExactMatch).toBe(false);
    expect(orderDiff.missingWords.length).toBeGreaterThan(0);
    expect(orderDiff.extraWords.length).toBeGreaterThan(0);
  });
});

