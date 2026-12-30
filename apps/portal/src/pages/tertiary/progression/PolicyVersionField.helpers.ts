import { type PolicyVersion } from './progression-write-api';

/** Read a string-list field from a standing rule body (outcomes per kind). */
export function ruleOutcomes(policy: PolicyVersion | null, kind: string): string[] | null {
  const outcomes = policy?.body.outcomes;
  if (typeof outcomes !== 'object' || outcomes === null) return null;
  const list = (outcomes as Record<string, unknown>)[kind];
  return Array.isArray(list) ? list.filter((o): o is string => typeof o === 'string') : null;
}

export function bodyString(policy: PolicyVersion | null, key: string): string | null {
  const value = policy?.body[key];
  return typeof value === 'string' ? value : null;
}

export function bodyNumber(policy: PolicyVersion | null, key: string): number | null {
  const value = policy?.body[key];
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

/** The policy's academic, fee, access and return consequences, as approved. */
export function bodyConsequences(policy: PolicyVersion | null): Record<string, string> | null {
  const value = policy?.body.consequences;
  if (typeof value !== 'object' || value === null) return null;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}
