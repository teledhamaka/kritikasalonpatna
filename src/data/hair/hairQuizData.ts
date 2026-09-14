import quizConfig from '../../../public/hair_quiz_config.json';

import {
  getHarmonyDescription,
  getLookTitle,
  getRecommendedServices,
  hairLookConfig,
  type HairLookPreferences,
} from './hairLookData';

export type HairQuizConfig = typeof quizConfig;

export const hairQuizConfig = quizConfig as HairQuizConfig;

export type HairQuizQuestion = (typeof hairQuizConfig.questions)[number];

export function createEmptyHairQuizAnswers(): Partial<HairLookPreferences> {
  return {};
}

export function getHairQuizQuestions() {
  return hairQuizConfig.questions;
}

export function getHairQuizQuestion(index: number) {
  return hairQuizConfig.questions[index];
}

export function getQuestionOptions(question: HairQuizQuestion): readonly any[] {
  return question.options ?? [];
}

export function setHairQuizAnswer(
  answers: Partial<HairLookPreferences>,
  question: HairQuizQuestion,
  value: string,
): Partial<HairLookPreferences> {
  return { ...answers, [question.preferenceKey]: value };
}

export function isHairQuizComplete(
  answers: Partial<HairLookPreferences>,
): answers is HairLookPreferences {
  return hairQuizConfig.questions.every(question =>
    Boolean(answers[question.preferenceKey as keyof HairLookPreferences])
  );
}

export function getHairQuizResult(
  services: any[],
  answers: HairLookPreferences,
) {
  const recommendations = getRecommendedServices(services, answers).slice(
    0,
    hairQuizConfig.settings.maximumRecommendations,
  );

  return {
    title: getHairQuizResultTitle(answers),
    lookTitle: getLookTitle(answers),
    harmony: getHarmonyDescription(answers),
    recommendations,
  };
}

export function getHairQuizResultTitle(answers: HairLookPreferences): string {
  if (answers.occasionId === 'bridal') return hairQuizConfig.result.titles.bridal;
  if (answers.vibeId === 'glam')       return hairQuizConfig.result.titles.glam;
  if (answers.vibeId === 'minimal')    return hairQuizConfig.result.titles.minimal;
  if (answers.vibeId === 'classic')    return hairQuizConfig.result.titles.classic;
  if (answers.vibeId === 'bold')       return hairQuizConfig.result.titles.bold;
  return hairQuizConfig.result.titles.default;
}

export function getHairQuizSelectionLabel(source: string, id: string): string {
  const collections: Record<string, readonly any[]> = {
    colours:   hairLookConfig.colours,
    occasions: hairLookConfig.occasions,
    outfits:   hairLookConfig.outfits,
    vibes:     hairLookConfig.vibes,
    lengths:   hairLookConfig.lengths,
    finishes:  hairLookConfig.finishes,
    shapes:    hairLookConfig.shapes,
  };

  const item = collections[source]?.find(option => option.id === id);
  return item?.label ?? item?.name ?? id;
}