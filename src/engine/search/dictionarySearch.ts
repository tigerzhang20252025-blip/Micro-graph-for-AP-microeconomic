import { ECONOMIC_DICTIONARY, EconomicTermDefinition } from '../../data/economicDictionary';

export interface SearchOptions {
  unit?: number; // 1 to 6
  category?: string; // 'all' or specific category
}

export interface ScoredTerm {
  term: EconomicTermDefinition;
  score: number;
  matchField: 'abbreviation' | 'en' | 'zh' | 'alias' | 'formula' | 'definition';
}

/**
 * Searches the economic dictionary with smart multi-field ranking.
 * Acronym/abbreviation exact and prefix matches are prioritized highest.
 * Handles parenthetical acronyms seamlessly (e.g. "Comparative Advantage (CA)").
 */
export function searchDictionary(query: string, options?: SearchOptions): EconomicTermDefinition[] {
  const cleanQuery = query.trim().toLowerCase();

  let pool = ECONOMIC_DICTIONARY;

  // Filter by Unit (strict equality when specified, including 0 or out-of-range)
  if (options?.unit !== undefined) {
    pool = pool.filter((item) => item.unit === options.unit);
  }

  // Filter by Category
  if (options?.category && options.category !== 'all') {
    pool = pool.filter((item) => item.category === options.category);
  }

  // If query is empty, return pool sorted by unit and English title
  if (!cleanQuery) {
    return [...pool].sort((a, b) => a.unit - b.unit || a.en.localeCompare(b.en));
  }

  // Support both ASCII (...) and full-width Chinese （...） parenthetical acronyms
  const parenMatch = cleanQuery.match(/[（(]([^）)]+)[）)]/);
  const parenAcronym = parenMatch ? parenMatch[1].trim().toLowerCase() : '';
  const strippedQuery = cleanQuery.replace(/[（(][^）)]*[）)]/g, '').trim();
  const normalizeEq = (s: string) => s.replace(/\s*=\s*/g, '=');
  const normQuery = normalizeEq(cleanQuery);
  const normStripped = normalizeEq(strippedQuery);
  const isPunctOnly = !/[\p{L}\p{N}]/u.test(cleanQuery);
  const queryTokens = normQuery.split(/[\s/,;&()（）]+/).filter(Boolean);
  const splitCompound = (s: string) =>
    s
      .split(/[\/&,]+/)
      .map((part) => normalizeEq(part.trim()))
      .filter(Boolean);
  const parenParts = parenAcronym ? splitCompound(parenAcronym) : [];

  const scored: ScoredTerm[] = [];

  for (const item of pool) {
    let score = 0;
    let matchField: ScoredTerm['matchField'] = 'definition';

    const abbr = item.abbreviation?.toLowerCase() || '';
    const normAbbr = normalizeEq(abbr);
    const en = item.en.toLowerCase();
    const zh = item.zh.toLowerCase();
    const aliases = (item.aliases || []).map((a) => a.toLowerCase());
    const formula = item.formula?.toLowerCase() || '';
    const normFormula = normalizeEq(formula);
    const defEn = item.definition.en.toLowerCase();
    const defZh = item.definition.zh.toLowerCase();

    const abbrList = splitCompound(abbr);

    // 0. Direct ID match
    if (item.id === cleanQuery || item.id === strippedQuery) {
      score = 2000;
      matchField = 'en';
    }
    // 1. Exact abbreviation match or parenthetical acronym match (Score: 1000)
    else if (
      (normAbbr && (normAbbr === normQuery || normAbbr === normStripped)) ||
      abbrList.includes(normQuery) ||
      (normStripped && abbrList.includes(normStripped)) ||
      parenParts.some((p) => abbrList.includes(p))
    ) {
      score = 1000;
      matchField = 'abbreviation';
    }
    // 2. Abbreviation starts with query (Score: 850; guard long non-acronym phrases & 1-char queries)
    else if (
      !isPunctOnly &&
      cleanQuery.length >= 2 &&
      abbrList.some((s) => (s.length <= 8 || cleanQuery.length >= 4) && s.startsWith(normQuery))
    ) {
      score = 850;
      matchField = 'abbreviation';
    }
    // 3. Exact English name / alias / topicCode match (Score: 700)
    else if (
      en === cleanQuery ||
      en === strippedQuery ||
      aliases.includes(cleanQuery) ||
      (strippedQuery && aliases.includes(strippedQuery)) ||
      item.topicCode.toLowerCase() === cleanQuery
    ) {
      score = 700;
      matchField = en === cleanQuery || en === strippedQuery ? 'en' : 'alias';
    }
    // 4. Exact Chinese name match or stripped query equals Chinese (Score: 700)
    else if (zh === cleanQuery || (strippedQuery && zh === strippedQuery)) {
      score = 700;
      matchField = 'zh';
    }
    // 5. English name starts with query (Score: 650 — checked BEFORE includes!)
    else if (!isPunctOnly && (en.startsWith(cleanQuery) || (strippedQuery && en.startsWith(strippedQuery)))) {
      score = 650;
      matchField = 'en';
    }
    // 6. English name contains query or query contains English name (Score: 600)
    else if (!isPunctOnly && (en.includes(cleanQuery) || (strippedQuery && en.includes(strippedQuery)) || (cleanQuery.includes(en) && en.length >= 4))) {
      score = 600;
      matchField = 'en';
    }
    // 7. Chinese name contains query or query contains Chinese name (Score: 550)
    else if (!isPunctOnly && (zh.includes(cleanQuery) || (strippedQuery && zh.includes(strippedQuery)) || (cleanQuery.includes(zh) && zh.length >= 2))) {
      score = 550;
      matchField = 'zh';
    }
    // 8. Abbreviation contains query (min 2 chars) or query contains abbreviation as a discrete token (Score: 500)
    else if (
      !isPunctOnly &&
      cleanQuery.length >= 2 &&
      abbr &&
      (normAbbr.includes(normQuery) || abbrList.some((a) => a.length >= 2 && queryTokens.includes(a)))
    ) {
      score = 500;
      matchField = 'abbreviation';
    }
    // 9. Aliases contain query (Score: 300)
    else if (!isPunctOnly && aliases.some((a) => normalizeEq(a).includes(normQuery) || (normStripped && normalizeEq(a).includes(normStripped)))) {
      score = 300;
      matchField = 'alias';
    }
    // 10. Formula contains query (Score: 200)
    else if (!isPunctOnly && (normFormula.includes(normQuery) || (normStripped && normFormula.includes(normStripped)))) {
      score = 200;
      matchField = 'formula';
    }
    // 11. Definition text contains query (Score: 100)
    else if (!isPunctOnly && (defEn.includes(cleanQuery) || defZh.includes(cleanQuery) || (strippedQuery && (defEn.includes(strippedQuery) || defZh.includes(strippedQuery))))) {
      score = 100;
      matchField = 'definition';
    }

    if (score > 0) {
      scored.push({ term: item, score, matchField });
    }
  }

  // Sort descending by score; if tied, sort by unit ascending then alphabet
  scored.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    if (a.term.unit !== b.term.unit) {
      return a.term.unit - b.term.unit;
    }
    return a.term.en.localeCompare(b.term.en);
  });

  return scored.map((s) => s.term);
}

/**
 * Returns a specific term by ID
 */
export function getTermById(termId: string): EconomicTermDefinition | undefined {
  return ECONOMIC_DICTIONARY.find((t) => t.id === termId);
}
