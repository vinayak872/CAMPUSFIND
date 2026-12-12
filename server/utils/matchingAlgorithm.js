const SCORE_WEIGHTS = Object.freeze({
  CATEGORY: 30,
  LOCATION: 30,
  COLOR: 20,
  TITLE: 10,
  DATE: 10,
});

const MAX_MATCHING_SCORE = 100;
const MIN_MATCH_THRESHOLD = 60;
const MAX_MATCH_RESULTS = 10;
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

const TITLE_STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'in',
  'on',
  'at',
  'of',
  'for',
  'to',
  'and',
  'or',
  'with',
  'my',
  'lost',
  'found',
  'item',
]);

/**
 * Normalizes a text value by converting to lowercase and trimming whitespace.
 */
function normalizeText(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/**
 * Splits a title into a Set of meaningful lowercase words (ignoring punctuation and filler words).
 */
function extractTitleWords(title) {
  const normalized = normalizeText(title);
  if (!normalized) {
    return new Set();
  }

  const words = normalized
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 0 && !TITLE_STOP_WORDS.has(word));

  return new Set(words);
}

/**
 * Checks whether two item titles share enough meaningful words to be considered similar.
 * Awards similarity when at least half of the shorter title's meaningful words overlap.
 */
function areTitlesSimilar(titleA, titleB) {
  const wordsA = extractTitleWords(titleA);
  const wordsB = extractTitleWords(titleB);

  if (wordsA.size === 0 || wordsB.size === 0) {
    return false;
  }

  let sharedCount = 0;
  for (const word of wordsA) {
    if (wordsB.has(word)) {
      sharedCount += 1;
    }
  }

  if (sharedCount === 0) {
    return false;
  }

  const minWordCount = Math.min(wordsA.size, wordsB.size);
  return sharedCount / minWordCount >= 0.5;
}

/**
 * Checks whether two dates are valid and fall within 3 days (72 hours) of each other.
 */
function areDatesWithinThreeDays(dateA, dateB) {
  if (!dateA || !dateB) {
    return false;
  }

  const timeA = new Date(dateA).getTime();
  const timeB = new Date(dateB).getTime();

  if (Number.isNaN(timeA) || Number.isNaN(timeB)) {
    return false;
  }

  return Math.abs(timeA - timeB) <= THREE_DAYS_MS;
}

/**
 * Calculates a deterministic rule-based matching score (0-100) between two items.
 * Note: This is a matching score, not a probability of ownership.
 */
function calculateMatchScore(sourceItem, candidateItem) {
  let matchingScore = 0;
  const reasons = [];

  const sourceCategory = normalizeText(sourceItem?.category);
  const candidateCategory = normalizeText(candidateItem?.category);
  if (sourceCategory && candidateCategory && sourceCategory === candidateCategory) {
    matchingScore += SCORE_WEIGHTS.CATEGORY;
    reasons.push(`Same category (+${SCORE_WEIGHTS.CATEGORY})`);
  }

  const sourceLocation = normalizeText(sourceItem?.location);
  const candidateLocation = normalizeText(candidateItem?.location);
  if (sourceLocation && candidateLocation && sourceLocation === candidateLocation) {
    matchingScore += SCORE_WEIGHTS.LOCATION;
    reasons.push(`Same location (+${SCORE_WEIGHTS.LOCATION})`);
  }

  const sourceColor = normalizeText(sourceItem?.color);
  const candidateColor = normalizeText(candidateItem?.color);
  if (sourceColor && candidateColor && sourceColor === candidateColor) {
    matchingScore += SCORE_WEIGHTS.COLOR;
    reasons.push(`Same color (+${SCORE_WEIGHTS.COLOR})`);
  }

  if (areTitlesSimilar(sourceItem?.title, candidateItem?.title)) {
    matchingScore += SCORE_WEIGHTS.TITLE;
    reasons.push(`Similar title (+${SCORE_WEIGHTS.TITLE})`);
  }

  if (areDatesWithinThreeDays(sourceItem?.date, candidateItem?.date)) {
    matchingScore += SCORE_WEIGHTS.DATE;
    reasons.push(`Event dates within 3 days (+${SCORE_WEIGHTS.DATE})`);
  }

  return {
    matchingScore,
    maxScore: MAX_MATCHING_SCORE,
    reasons,
  };
}

/**
 * Resolves an item's string ID safely across Mongoose documents and plain objects.
 */
function getItemId(item) {
  const rawId = item?._id ?? item?.id;
  return rawId ? String(rawId) : '';
}

/**
 * Finds, scores, filters, and ranks potential matches for a target item.
 * Only compares opposite types (lost <-> found), excludes recovered items and self,
 * keeps scores >= 60, sorts highest first, and caps results at 10.
 */
function findMatchingItems(
  sourceItem,
  candidateItems = [],
  options = {}
) {
  // Fail soft on invalid options: null/non-object falls back to defaults,
  // and non-finite numbers are replaced instead of corrupting the filter/cap.
  const rawOptions = options && typeof options === 'object' ? options : {};
  const minScore = Number.isFinite(rawOptions.minScore)
    ? rawOptions.minScore
    : MIN_MATCH_THRESHOLD;
  const maxResults =
    typeof rawOptions.maxResults === 'number' && !Number.isNaN(rawOptions.maxResults)
      ? Math.max(0, Math.floor(rawOptions.maxResults))
      : MAX_MATCH_RESULTS;

  const sourceType = normalizeText(sourceItem?.type);
  if (sourceType !== 'lost' && sourceType !== 'found') {
    return [];
  }

  const targetOppositeType = sourceType === 'lost' ? 'found' : 'lost';
  const sourceId = getItemId(sourceItem);

  // Fail soft on non-iterable candidate collections instead of throwing.
  const candidates = Array.isArray(candidateItems) ? candidateItems : [];

  const scoredMatches = [];

  for (const candidate of candidates) {
    if (!candidate) continue;

    const candidateId = getItemId(candidate);
    if (sourceId && candidateId && candidateId === sourceId) {
      continue;
    }

    if (normalizeText(candidate.type) !== targetOppositeType) {
      continue;
    }

    if (normalizeText(candidate.status) !== 'active') {
      continue;
    }

    const { matchingScore, maxScore, reasons } = calculateMatchScore(
      sourceItem,
      candidate
    );

    if (matchingScore >= minScore) {
      scoredMatches.push({
        item: candidate,
        matchingScore,
        maxScore,
        reasons,
      });
    }
  }

  scoredMatches.sort((a, b) => b.matchingScore - a.matchingScore);

  return scoredMatches.slice(0, maxResults);
}

module.exports = {
  SCORE_WEIGHTS,
  MAX_MATCHING_SCORE,
  MIN_MATCH_THRESHOLD,
  MAX_MATCH_RESULTS,
  THREE_DAYS_MS,
  normalizeText,
  extractTitleWords,
  areTitlesSimilar,
  areDatesWithinThreeDays,
  calculateMatchScore,
  findMatchingItems,
};
