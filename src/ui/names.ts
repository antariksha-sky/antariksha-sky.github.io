import type { BodyId } from '../engine/index.ts';
import { t } from './text.ts';

const NAMES: Readonly<Record<BodyId, string>> = {
  sun: t('Sun'), moon: t('Moon'), mercury: t('Mercury'), venus: t('Venus'), mars: t('Mars'),
  jupiter: t('Jupiter'), saturn: t('Saturn'), uranus: t('Uranus'), neptune: t('Neptune'),
};
export const bodyName = (id: BodyId) => NAMES[id];
