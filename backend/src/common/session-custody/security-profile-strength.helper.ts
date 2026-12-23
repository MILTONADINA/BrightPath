/**
 * Feature 33 FR-019: is a new security profile version weaker than one in
 * force? The parameter catalogue declares no direction, so any change to the
 * values an entry admits counts. Required provider features and the age of
 * activation evidence (isEvidenceStale) have an order the code defines.
 */
import { valueSatisfiesRule } from './security-profile-comparison.helper';
import type {
  ProfileEntryRule,
  SecurityProfileVersion,
} from './security-profile.helper';

export type ProfileStrength = Pick<
  SecurityProfileVersion,
  'parameters' | 'evidenceMaxAgeSeconds'
>;

/** Every value `next` admits is admitted by `current`. */
function admitsNoMore(
  next: ProfileEntryRule,
  current: ProfileEntryRule,
): boolean {
  if ('allowed' in next) {
    return next.allowed.every((value) => valueSatisfiesRule(value, current));
  }
  if ('allowed' in current) {
    return next.min === next.max && current.allowed.includes(next.min);
  }
  return next.min >= current.min && next.max <= current.max;
}

/**
 * The names of the settings on which `next` is weaker than `current`. An entry
 * that is removed (a configured value is no longer checked), added (a value
 * that was refused as unbound may now pass) or changed in either direction (a
 * narrower one can force the weakest approved value) counts as weaker.
 */
export function weakenedSettings(
  next: ProfileStrength,
  current: ProfileStrength,
): string[] {
  const before = current.parameters.entries;
  const after = next.parameters.entries;
  const weakened = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .sort()
    .filter(
      (key) =>
        !before[key] ||
        !after[key] ||
        !admitsNoMore(after[key], before[key]) ||
        !admitsNoMore(before[key], after[key]),
    );
  const required = new Set(next.parameters.required_provider_features);
  for (const feature of current.parameters.required_provider_features) {
    if (!required.has(feature)) weakened.push(`provider_feature:${feature}`);
  }
  if (next.evidenceMaxAgeSeconds > current.evidenceMaxAgeSeconds) {
    weakened.push('evidence_max_age_seconds');
  }
  return weakened;
}
