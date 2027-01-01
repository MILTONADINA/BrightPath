/**
 * Boundary shape of the free-form objects of a country-profile proposal. The
 * service still judges their content; this bounds and shapes them.
 */
import { ValidateBy, type ValidationOptions } from 'class-validator';

const MAX_KEYS = 20;
const MAX_ITEMS = 100;
const MAX_TEXT = 500;

type Test = (key: string, value: unknown) => boolean;

const text = (v: unknown) => typeof v === 'string' && v.length <= MAX_TEXT;

const texts = (v: unknown) =>
  Array.isArray(v) && v.length > 0 && v.length <= MAX_ITEMS && v.every(text);

const isObject = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

function shaped(name: string, test: Test, options?: ValidationOptions) {
  return ValidateBy(
    {
      name,
      validator: {
        validate: (value: unknown) => {
          if (!isObject(value)) return false;
          const entries = Object.entries(value);
          return (
            entries.length <= MAX_KEYS &&
            entries.every(([k, v]) => k.length <= 64 && test(k, v))
          );
        },
        defaultMessage: () => '$property has an unsupported shape',
      },
    },
    options,
  );
}

/** A flat policy: each value is a scalar or a non-empty list of texts. */
export const IsPolicyObject = () =>
  shaped(
    'isPolicyObject',
    (_k, v) =>
      text(v) || typeof v === 'number' || typeof v === 'boolean' || texts(v),
  );

/** phone, address and name rule sets, and the offered label sets. */
export const IsLocaleRules = () =>
  shaped('isLocaleRules', (k, v) =>
    k === 'label_sets'
      ? Array.isArray(v) && v.length <= MAX_ITEMS && v.every(text)
      : ['phone', 'address', 'name'].includes(k) && isObject(v),
  );

/** Per claim, at least one evidence reference. */
export const IsEvidenceRefs = () =>
  shaped('isEvidenceRefs', (_k, v) => texts(v));
