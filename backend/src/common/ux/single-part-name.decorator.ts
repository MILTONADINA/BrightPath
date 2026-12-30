import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';
import {
  validateNameParts,
  validatePersonName,
  type UxContentVerdict,
} from './ux-plain-content.helper';

/**
 * Feature 40 FR-016 (BP-UX-PLAIN-CONTENT-001): a single-part name is valid.
 *
 * A person needs AT LEAST ONE name part (given OR family); neither is
 * mandatory on its own, any script is accepted, and each present part obeys
 * `validatePersonName` (non-blank after trim, <= 100 characters, no control
 * characters). The rule is `validateNameParts` from ux-plain-content.helper;
 * this file only binds it to class-validator.
 *
 * Modes:
 * - `create`: the record must end with at least one non-blank part. Put the
 *   decorator on the always-present property (the given-name key), so it runs
 *   even when the family part is absent.
 * - `update`: only the parts the payload sends are checked. Put the decorator
 *   on BOTH optional properties; class-validator runs it only for a property
 *   that is present. Clearing the family part (`''`) is allowed; clearing the
 *   given part is allowed only when the same payload sends a non-blank family
 *   part, so an update can never blank both parts at once.
 * - `full`: one free-text full-name property that the service splits on
 *   whitespace into first token (given) and last token (family); a single
 *   token is a single-part name.
 *
 * The error never echoes the submitted value (FR-009 / FR-011).
 */
export type SinglePartNameMode = 'create' | 'update' | 'full';

export interface SinglePartNameOptions {
  mode: SinglePartNameMode;
  /** Property holding the given name (or the full name in `full` mode). */
  given: string;
  /** Property holding the family name; unused in `full` mode. */
  family?: string;
}

const text = (v: unknown): string | undefined =>
  typeof v === 'string' ? v : undefined;
const blank = (v: unknown): boolean => typeof v !== 'string' || v.trim() === '';

/** Split exactly as the services persist a full name (first / last token). */
export function splitFullName(full: string): { given: string; family: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { given: '', family: '' };
  if (parts.length === 1) return { given: parts[0], family: '' };
  return { given: parts[0], family: parts[parts.length - 1] };
}

/** Pure verdict, exported for the row test and for services. */
export function singlePartNameVerdict(
  object: Record<string, unknown>,
  options: SinglePartNameOptions,
): UxContentVerdict {
  const given = object[options.given];
  const family = options.family ? object[options.family] : undefined;

  if (options.mode === 'full') {
    if (typeof given !== 'string') return { ok: false, reason: 'not_text' };
    const split = splitFullName(given);
    return validateNameParts({
      given_name: split.given,
      family_name: split.family,
    });
  }

  if (options.mode === 'create') {
    return validateNameParts({
      given_name: text(given),
      family_name: text(family),
    });
  }

  // update
  if (given !== undefined) {
    if (!blank(given)) {
      const v = validatePersonName(given as string);
      if (!v.ok) return v;
    } else if (blank(family)) {
      return { ok: false, reason: 'empty' };
    }
  }
  if (family !== undefined && !blank(family)) {
    return validatePersonName(family as string);
  }
  if (family !== undefined && typeof family !== 'string') {
    return { ok: false, reason: 'not_text' };
  }
  return { ok: true };
}

export function HasSinglePartName(
  options: SinglePartNameOptions,
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol): void => {
    registerDecorator({
      name: 'singlePartName',
      target: target.constructor,
      propertyName: propertyName as string,
      options: {
        message:
          'Enter at least one name. A single name is fine; each part can be up to 100 characters.',
        ...validationOptions,
      },
      validator: {
        validate(_value: unknown, args: ValidationArguments): boolean {
          return singlePartNameVerdict(
            args.object as Record<string, unknown>,
            options,
          ).ok;
        },
      },
    });
  };
}
