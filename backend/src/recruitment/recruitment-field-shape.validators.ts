/**
 * Feature 32 FR-011: the nested shape of the two open maps at the boundary.
 * Which application field is allowed stays the service's decision
 * (screenApplicationFields), so a protected field keeps its own refusal reason;
 * here a key must read as a field name and a value must be bounded.
 */
import { registerDecorator, type ValidationOptions } from 'class-validator';

const FIELD_NAME = /^[A-Za-z][A-Za-z _-]{0,63}$/;
const MAX_KEYS = 50;
const MAX_ITEMS = 100;
const MAX_TEXT = 10_000;
/** fields > employment_history > one entry > one value. */
const MAX_DEPTH = 3;

const isMap = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

function isBounded(value: unknown, depth: number): boolean {
  if (typeof value === 'string') return value.length <= MAX_TEXT;
  if (value === null || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (depth >= MAX_DEPTH) return false;
  if (Array.isArray(value))
    return (
      value.length <= MAX_ITEMS && value.every((v) => isBounded(v, depth + 1))
    );
  return isMap(value) && isFieldMap(value, depth + 1);
}

function isFieldMap(value: unknown, depth = 1): boolean {
  if (!isMap(value)) return false;
  const entries = Object.entries(value);
  return (
    entries.length <= MAX_KEYS &&
    entries.every(([k, v]) => FIELD_NAME.test(k) && isBounded(v, depth))
  );
}

/** One finite number per criterion; the service checks which criteria. */
function isScoreMap(value: unknown): boolean {
  if (!isMap(value)) return false;
  const scores = Object.values(value);
  return scores.length <= MAX_KEYS && scores.every((n) => Number.isFinite(n));
}

const shape =
  (name: string, holds: (value: unknown) => boolean, message: string) =>
  (options?: ValidationOptions) =>
  (object: object, propertyName: string) =>
    registerDecorator({
      name,
      target: object.constructor,
      propertyName,
      options: { message: `${propertyName} ${message}`, ...options },
      validator: { validate: (value: unknown) => holds(value) },
    });

export const IsApplicationFieldMap = shape(
  'isApplicationFieldMap',
  (value) => isFieldMap(value),
  'must map field names to bounded text, numbers, lists or entries',
);

export const IsScoreMap = shape(
  'isScoreMap',
  isScoreMap,
  'must map each criterion to one number',
);
