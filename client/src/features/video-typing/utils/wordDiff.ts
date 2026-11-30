/**
 * VocaLearn — Word-level Comparison & Diff Utility
 * Performs deterministic Longest Common Subsequence (LCS) comparison between
 * target spoken transcript and user's typed submission.
 */

export type WordDiffStatus = 'correct' | 'missing' | 'extra';

export interface WordDiffToken {
  word: string;
  status: WordDiffStatus;
}

export interface WordDiffResult {
  isExactMatch: boolean;
  targetWords: string[];
  typedWords: string[];
  tokens: WordDiffToken[];
  missingWords: string[];
  extraWords: string[];
  correctWordsCount: number;
}

/**
 * Normalizes a word token for fuzzy matching (lowercased, stripped of common punctuation)
 */
export function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()?"'’]/g, '')
    .trim();
}

/**
 * Splits text into non-empty word tokens while preserving visible formatting
 */
export function splitWords(text: string): string[] {
  if (!text) return [];
  return text.trim().split(/\s+/).filter((w) => w.length > 0);
}

/**
 * Computes word diff between target transcript and user typed text using LCS
 */
export function computeWordDiff(target: string, typed: string): WordDiffResult {
  const targetWords = splitWords(target);
  const typedWords = splitWords(typed);

  const cleanTarget = target.trim();
  const cleanTyped = typed.trim();
  const isExactMatch = cleanTarget.toLowerCase() === cleanTyped.toLowerCase();

  const n = targetWords.length;
  const m = typedWords.length;

  // Build LCS matrix based on normalized word comparison
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      if (normalizeWord(targetWords[i - 1]) === normalizeWord(typedWords[j - 1])) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to reconstruct aligned tokens
  let i = n;
  let j = m;
  const reversedTokens: WordDiffToken[] = [];
  const missingWords: string[] = [];
  const extraWords: string[] = [];
  let correctWordsCount = 0;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && normalizeWord(targetWords[i - 1]) === normalizeWord(typedWords[j - 1])) {
      reversedTokens.push({
        word: typedWords[j - 1],
        status: 'correct',
      });
      correctWordsCount++;
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      // Word exists in typed text but not in target (Extra)
      const extraWord = typedWords[j - 1];
      reversedTokens.push({
        word: extraWord,
        status: 'extra',
      });
      extraWords.unshift(extraWord);
      j--;
    } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
      // Word exists in target but was not typed (Missing)
      const missingWord = targetWords[i - 1];
      reversedTokens.push({
        word: missingWord,
        status: 'missing',
      });
      missingWords.unshift(missingWord);
      i--;
    }
  }

  const tokens = reversedTokens.reverse();

  return {
    isExactMatch,
    targetWords,
    typedWords,
    tokens,
    missingWords,
    extraWords,
    correctWordsCount,
  };
}

