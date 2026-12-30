import { registerDecorator, type ValidationOptions } from 'class-validator';
import {
  UX_ADDRESS_LINE_MAX_LENGTH,
  UX_ADDRESS_MAX_LINES,
  UX_FAMILY_LABEL_MAX_LENGTH,
  validateAddressLines,
  validateFamilyLabel,
} from './ux-plain-content.helper';

/**
 * Feature 40 FR-016 (BP-UX-PLAIN-CONTENT-001) class-validator bindings for
 * the plain-content rules in ux-plain-content.helper.ts.
 *
 * - IsFamilyLabel: a family/relationship label ("Aunt", "Grandmother",
 *   "Mama mdogo", any script) is configurable data, validated for SHAPE only
 *   (non-blank, at most 40 characters, no control characters). It is never an
 *   English-only enum rejection. A per-tenant configurable label list is not
 *   defined by the spec or BLUEPRINT.md and is not built here.
 * - IsFreeFormAddress: an address is free-form lines separated by line
 *   breaks; no postcode, street number or Western ordering is required.
 *
 * An empty string is treated like an omitted optional field, as before this
 * binding; pair these decorators with @IsOptional() where the field is
 * optional. Messages are blame-free (FR-016).
 */

/** Splits a free-form address into its lines (CRLF, LF or CR). */
export function addressLines(value: string): string[] {
  return value.split(/\r\n|\n|\r/);
}

export function IsFamilyLabel(options?: ValidationOptions): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isFamilyLabel',
      target: target.constructor,
      propertyName: String(propertyName),
      options: {
        message: `$property can be any family label up to ${UX_FAMILY_LABEL_MAX_LENGTH} characters, without control characters`,
        ...options,
      },
      validator: {
        validate(value: unknown): boolean {
          if (value === '') return true;
          return typeof value === 'string' && validateFamilyLabel(value).ok;
        },
      },
    });
  };
}

export function IsFreeFormAddress(
  options?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isFreeFormAddress',
      target: target.constructor,
      propertyName: String(propertyName),
      options: {
        message: `$property can have up to ${UX_ADDRESS_MAX_LINES} lines of up to ${UX_ADDRESS_LINE_MAX_LENGTH} characters each, without blank lines or control characters`,
        ...options,
      },
      validator: {
        validate(value: unknown): boolean {
          if (value === '') return true;
          return (
            typeof value === 'string' &&
            validateAddressLines(addressLines(value)).ok
          );
        },
      },
    });
  };
}
