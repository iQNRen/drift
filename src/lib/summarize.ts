function splitSentences(text: string): string[] {
  const normalized = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ');
  return normalized
    .split(/(?<=[。！？!?；;])|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && s.length <= 180);
}

function bigrams(input: string): string[] {
  const clean = input.replace(/[^\u4e00-\u9fffa-zA-Z0-9]/g, '').toLowerCase();
  const out: string[] = [];
  for (let i = 0; i < clean.length - 1; i += 1) {
    out.push(clean.slice(i, i + 2));
  }
  return out;
}

export function extractKeyPoints(text: string, count = 3): string[] {
  if (!text) return [];
  const sentences = splitSentences(text);
  if (sentences.length === 0) return [];
  if (sentences.length <= count) return sentences;

  const freq = new Map<string, number>();
  sentences.forEach((sentence) => {
    bigrams(sentence).forEach((token) => freq.set(token, (freq.get(token) ?? 0) + 1));
  });

  const scored = sentences.map((sentence, index) => {
    const tokens = bigrams(sentence);
    const raw = tokens.reduce((sum, token) => sum + (freq.get(token) ?? 0), 0);
    const density = raw / Math.sqrt(Math.max(tokens.length, 1));
    const positionBonus = index === 0 ? 6 : index < 3 ? 2.5 : 0;
    const lengthPenalty = sentence.length > 120 ? 0.9 : 1;
    return { sentence, index, score: (density + positionBonus) * lengthPenalty };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(count, 4))
    .sort((a, b) => a.index - b.index)
    .map((item) => item.sentence);
}

export function shortSummaryFromPoints(points: string[], maxLength = 120): string {
  const joined = points.join(' ');
  return joined.length > maxLength ? `${joined.slice(0, maxLength)}…` : joined;
}