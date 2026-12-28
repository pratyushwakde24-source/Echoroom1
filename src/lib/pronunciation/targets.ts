import targetsData from '../../../fixtures/pronunciation-targets.json';
import type { PronunciationTarget } from '../../types/echoroom.ts';

export const PRONUNCIATION_TARGETS: PronunciationTarget[] = targetsData as PronunciationTarget[];

export function getPronunciationTargetById(id: string): PronunciationTarget | undefined {
  return PRONUNCIATION_TARGETS.find((t) => t.id === id);
}
