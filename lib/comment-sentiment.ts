export type CommentSentiment = "positive" | "negative" | "neutral" | "mixed";

export const COMMENT_SENTIMENT_VERSION = "2";

type DictionaryEntry = readonly [phrase: string, weight: number];

const POSITIVE_DICTIONARY: readonly DictionaryEntry[] = [
  ["tuyệt vời", 5], ["tuyệt hảo", 5], ["xuất sắc", 5], ["đáng trải nghiệm", 5],
  ["highly recommend", 5], ["sẽ quay lại", 5], ["đáng thử", 4], ["hài lòng", 4],
  ["không có gì phải chê", 4], ["ngon miệng", 4], ["đáng tiền", 4],
  ["hợp lý", 4], ["xứng đáng", 4], ["nhiệt tình", 3], ["than thien", 3],
  ["thân thiện", 3], ["chu đáo", 3], ["nhanh chóng", 3], ["sạch sẽ", 3],
  ["thoáng mát", 3], ["thoải mái", 3], ["đậm đà", 3], ["vừa miệng", 3],
  ["thơm", 3], ["hấp dẫn", 3], ["chất lượng", 3], ["chuyên nghiệp", 3],
  ["đẹp", 3], ["ngon", 3], ["tốt", 3], ["khá ngon", 4], ["recommend", 4],
];

const NEGATIVE_DICTIONARY: readonly DictionaryEntry[] = [
  ["không muốn quay lại", 5], ["không hài lòng", 5], ["không đáng tiền", 5],
  ["không có gì phải chê", 0], ["thiếu chuyên nghiệp", 5], ["thiếu nhiệt tình", 4],
  ["khẩu phần hơi ít", 3], ["khẩu phần ít", 3],
  ["không phải quá ngon", 4], ["không ngon lắm", 5], ["không ngon", 5],
  ["quá mặn", 4], ["khó ăn", 4], ["hơi đắt", 4], ["quá đắt", 5],
  ["giá hơi cao", 4], ["giá cao", 4], ["đồ ăn nguội", 4], ["phục vụ chậm", 4],
  ["chật chội", 4], ["mất vệ sinh", 5], ["không rộng", 4],
  ["thất vọng", 5], ["khó chịu", 4], ["phục vụ kém", 5], ["đắt", 3],
  ["dở", 4], ["tệ", 4], ["kém", 4], ["nhạt", 3], ["nguội", 3],
  ["mặn", 3], ["bẩn", 4], ["chậm", 3], ["chật", 3],
];

const CLAUSE_BREAKERS = [
  "mặc dù vậy", "trái lại", "mặc dù", "tuy nhiên", "nhưng", "song", "dù",
];

const NEGATIONS = ["không hề", "chẳng hề", "không phải", "không", "chẳng", "chưa"];

function removeMarks(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d");
}

export function normalizeComment(value: string): string {
  return removeMarks(value.toLowerCase())
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeCommentPreservingMarks(value: string): string {
  return value.toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value: string): string[] {
  return value ? value.split(/\s+/).filter(Boolean) : [];
}

function normalizedPhrase(phrase: string): string {
  return removeMarks(normalizeComment(phrase));
}

type Match = {
  kind: "positive" | "negative";
  weight: number;
  key: string;
  start: number;
  end: number;
};

function findPhraseMatches(
  tokens: string[],
  dictionary: readonly DictionaryEntry[],
  kind: Match["kind"],
  accented: boolean,
): Match[] {
  const matches: Match[] = [];

  const entries = [...dictionary]
    .map(([phrase, weight]) => ({
      phrase: accented ? normalizeCommentPreservingMarks(phrase) : normalizedPhrase(phrase),
      weight,
      key: normalizedPhrase(phrase),
    }))
    .sort((a, b) => b.phrase.split(" ").length - a.phrase.split(" ").length);

  for (const entry of entries) {
    const phraseTokens = tokenize(entry.phrase);
    if (phraseTokens.length === 0) continue;

    for (let start = 0; start <= tokens.length - phraseTokens.length; start += 1) {
      const same = phraseTokens.every((token, offset) => tokens[start + offset] === token);
      if (!same) continue;

      const end = start + phraseTokens.length;
      const overlaps = matches.some((match) => start < match.end && end > match.start);
      if (overlaps) continue;

      matches.push({
        kind,
        weight: entry.weight,
        key: entry.key,
        start,
        end,
      });
    }
  }

  return matches;
}

function splitClauses(normalized: string): string[] {
  let text = normalized;
  for (const breaker of [...CLAUSE_BREAKERS].sort((a, b) => b.length - a.length)) {
    text = text.split(breaker).join(" | ");
  }
  return text
    .split(/[|,;]/)
    .map((clause) => clause.trim())
    .filter(Boolean);
}

function isNegationInScope(
  tokens: string[],
  match: Match,
): { negated: boolean; negationCount: number } {
  if (match.key.startsWith("khong ") || match.key.startsWith("khong ")) {
    return { negated: false, negationCount: 0 };
  }

  const before = removeMarks(tokens.slice(Math.max(0, match.start - 5), match.start).join(" "))
    .split(/\s+/)
    .filter(Boolean);
  const negationPhrases = [...NEGATIONS]
    .map(normalizedPhrase)
    .sort((a, b) => b.length - a.length);

  let negationCount = 0;
  for (let index = 0; index < before.length; index += 1) {
    if (before[index] === "khong" && before[index + 1] === "gian") continue;

    const remaining = before.slice(index).join(" ");
    const found = negationPhrases.find((phrase) =>
      remaining === phrase || remaining.startsWith(`${phrase} `),
    );
    if (found) {
      negationCount += 1;
      index += tokenize(found).length - 1;
    }
  }

  return { negated: negationCount % 2 === 1, negationCount };
}

export function debugCommentSentiment(content: string): { clauses: string[]; matches: Match[] } {
  const normalized = normalizeCommentPreservingMarks(content);
  const clauses = splitClauses(normalized);
  const matches: Match[] = [];
  for (const clause of clauses) {
    const accented = /[^\x00-\x7f]/.test(clause);
    const matchingClause = accented ? clause : normalizeComment(clause);
    const tokens = tokenize(matchingClause);
    matches.push(
      ...findPhraseMatches(tokens, POSITIVE_DICTIONARY, "positive", accented),
      ...findPhraseMatches(tokens, NEGATIVE_DICTIONARY, "negative", accented),
    );
  }
  return { clauses, matches };
}

export function analyzeCommentSentiment(content: string): CommentSentiment {
  if (!content || !content.trim()) return "neutral";

  const normalized = normalizeCommentPreservingMarks(content);
  if (!normalized) return "neutral";

  let positiveScore = 0;
  let negativeScore = 0;

  for (const clause of splitClauses(normalized)) {
    const accented = /[^\x00-\x7f]/.test(clause);
    const matchingClause = accented ? clause : normalizeComment(clause);
    const tokens = tokenize(matchingClause);
    if (tokens.length === 0) continue;

    const matches = [
      ...findPhraseMatches(tokens, POSITIVE_DICTIONARY, "positive", accented),
      ...findPhraseMatches(tokens, NEGATIVE_DICTIONARY, "negative", accented),
    ]
      .sort((a, b) => (b.end - b.start) - (a.end - a.start));

    const selected: Match[] = [];
    for (const match of matches) {
      if (selected.some((item) => match.start < item.end && match.end > item.start)) continue;
      if (match.weight <= 0) continue;
      selected.push(match);
    }

    const uniqueSignals = new Map<string, Match>();
    for (const match of selected) {
      if (match.key === "ban") {
        const before = tokens.slice(Math.max(0, match.start - 4), match.start).join(" ");
        if (/\b(?:[0-9]+|hai|ba|bon|mot|cac)\b/.test(before)
          || before.includes("tang")
          || before.includes("ban ghe")) {
          continue;
        }
      }
      const uniqueKey = `${match.kind}:${match.key}`;
      if (!uniqueSignals.has(uniqueKey)) uniqueSignals.set(uniqueKey, match);
    }

    for (const match of uniqueSignals.values()) {
      const isExplicitNegativePhrase =
        match.kind === "negative"
        && (match.key.startsWith("khong ") || match.key.startsWith("khong"));
      const negation = isExplicitNegativePhrase
        ? { negated: false, negationCount: 0 }
        : isNegationInScope(tokens, match);

      if (negation.negated) {
        if (match.kind === "positive") negativeScore += match.weight;
        else positiveScore += match.weight;
      } else if (match.kind === "positive") {
        positiveScore += match.weight;
      } else {
        negativeScore += match.weight;
      }
    }
  }

  if (positiveScore > 0 && negativeScore > 0) return "mixed";
  if (positiveScore > 0) return "positive";
  if (negativeScore > 0) return "negative";
  return "neutral";
}
