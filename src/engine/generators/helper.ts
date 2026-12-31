import { PracticeOption } from '../../data/practiceQuestions';
import { BilingualText } from '../../types/registry';

let questionIdCounter = 0;

export function nextQuestionId(prefix: string): string {
  questionIdCounter += 1;
  return `${prefix}-${Date.now()}-${questionIdCounter}-${randomInt(100, 999)}`;
}

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function randomChoice<T>(arr: T[]): T {
  if (arr.length === 0) {
    throw new Error('randomChoice called with an empty array');
  }
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffleArray<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export interface RawOptionSpec {
  isCorrect: boolean;
  text: BilingualText;
  explanation: BilingualText;
}

/**
 * Shuffles 1 correct option and 3 distractors, assigning them IDs 'A', 'B', 'C', 'D'
 * and returning the structured options array along with the correctOptionId.
 */
export function buildFourOptions(
  correctOpt: { text: BilingualText; explanation: BilingualText },
  distractors: Array<{ text: BilingualText; explanation: BilingualText }>
): { options: PracticeOption[]; correctOptionId: 'A' | 'B' | 'C' | 'D' } {
  if (distractors.length < 3) {
    throw new Error(`buildFourOptions requires at least 3 distractors, got ${distractors.length}`);
  }
  // Ensure we pick 3 distractors whose text does not collide with the correct answer or each other
  const seenEn = new Set<string>([correctOpt.text.en.trim()]);
  const seenZh = new Set<string>([correctOpt.text.zh.trim()]);
  const chosenDistractors: Array<{ text: BilingualText; explanation: BilingualText }> = [];

  for (const d of shuffleArray(distractors)) {
    const en = d.text.en.trim();
    const zh = d.text.zh.trim();
    if (!seenEn.has(en) && !seenZh.has(zh)) {
      seenEn.add(en);
      seenZh.add(zh);
      chosenDistractors.push(d);
    }
    if (chosenDistractors.length === 3) break;
  }

  if (chosenDistractors.length < 3) {
    throw new Error(`buildFourOptions found fewer than 3 unique distractors for "${correctOpt.text.en}"`);
  }
  
  const rawList: RawOptionSpec[] = [
    { isCorrect: true, text: correctOpt.text, explanation: correctOpt.explanation },
    ...chosenDistractors.map(d => ({ isCorrect: false, text: d.text, explanation: d.explanation }))
  ];

  const shuffled = shuffleArray(rawList);
  const ids: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
  let correctId: 'A' | 'B' | 'C' | 'D' = 'A';

  const options: PracticeOption[] = shuffled.map((item, idx) => {
    const optId = ids[idx];
    if (item.isCorrect) {
      correctId = optId;
    }
    return {
      id: optId,
      text: item.text,
      explanation: item.explanation
    };
  });

  return { options, correctOptionId: correctId };
}
