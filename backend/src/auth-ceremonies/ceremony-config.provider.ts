import {
  type CeremonyConfig,
  type CeremonyConfigResult,
  loadCeremonyConfig,
} from './ceremony-lifetimes.config';
import { ceremonyUnavailable } from './auth-abuse-budget.service';

export const CEREMONY_CONFIG = Symbol('CEREMONY_CONFIG');

export const ceremonyConfigProvider = {
  provide: CEREMONY_CONFIG,
  useFactory: (): CeremonyConfigResult => loadCeremonyConfig(process.env),
};

/** Missing configuration is degraded, never a code default (FR-013). */
export function requireCeremonyConfig(
  result: CeremonyConfigResult,
): CeremonyConfig {
  if (!result.ok) throw ceremonyUnavailable();
  return result.config;
}
