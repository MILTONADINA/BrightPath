import { getMetadataStorage } from 'class-validator';
import { DECIMAL_MONEY } from '../../common/exact-money.decorator';

const MODEL_PROPERTIES = 'swagger/apiModelProperties';
const PUBLISHED_KEY: Record<string, string> = {
  maxLength: 'maxLength',
  minLength: 'minLength',
  min: 'minimum',
  max: 'maximum',
};

/**
 * What `@IsDateString` accepts, as the ISO 8601 subset a client should send:
 * a calendar date, optionally with a time and offset.
 */
export const ISO_8601_PATTERN =
  '^\\d{4}-\\d{2}-\\d{2}(?:[Tt ]\\d{2}:\\d{2}(?::\\d{2}(?:\\.\\d+)?)?(?:[Zz]|[+-]\\d{2}(?::?\\d{2})?)?)?$';

const NUMERIC_TYPES = new Set<unknown>([Number, 'number']);

const STRING_ONLY = new Set(['isNotEmpty', 'matches', 'isDateString']);

type Rule = { name?: string; constraints?: unknown[]; propertyName: string };

/**
 * The OpenAPI members a rule implies, beyond a length or numeric bound:
 * `IsInt` is an integer (not `number`, which Dart generates as `num`),
 * `IsUUID` a uuid, `IsNotEmpty` at least one character, `Matches` its regex,
 * `IsDateString` the ISO 8601 pattern and `IsExactMoney` its decimal pattern
 * and range.
 */
function impliedMembers(rule: Rule): Record<string, unknown> {
  const [first, second] = rule.constraints ?? [];
  switch (rule.name) {
    case 'isInt':
      return { type: 'integer' };
    case 'isUuid':
      return { format: 'uuid' };
    case 'isNotEmpty':
      return { minLength: 1 };
    case 'matches':
      return first instanceof RegExp ? { pattern: first.source } : {};
    case 'isDateString':
      return { pattern: ISO_8601_PATTERN };
    case 'isExactMoney':
      return {
        pattern: DECIMAL_MONEY.source,
        minimum: Number(first),
        maximum: Number(second),
      };
    default:
      return {};
  }
}

/**
 * Publish, in the OpenAPI schema, every length, numeric and shape rule the
 * class ENFORCES with class-validator, so the generated TypeScript and Dart
 * clients see the same limits as the server. The validator stays the single
 * source: a member is copied only when the @ApiProperty does not already state
 * it, and the published value can never drift from the enforced one.
 */
export function publishEnforcedBounds(
  ...classes: Array<new (...args: never[]) => object>
): void {
  for (const cls of classes) {
    for (const rule of getMetadataStorage().getTargetValidationMetadatas(
      cls,
      '',
      false,
      false,
    ) as Rule[]) {
      const key = PUBLISHED_KEY[rule.name ?? ''];
      const enforced: unknown = (rule.constraints ?? [])[0];
      const implied: Record<string, unknown> =
        key && typeof enforced === 'number'
          ? { [key]: enforced }
          : impliedMembers(rule);
      const target = cls.prototype as object;
      const published = Reflect.getMetadata(
        MODEL_PROPERTIES,
        target,
        rule.propertyName,
      ) as Record<string, unknown> | undefined;
      if (!published) continue;
      if (
        STRING_ONLY.has(rule.name ?? '') &&
        Reflect.getMetadata('design:type', target, rule.propertyName) !== String
      ) {
        continue;
      }
      const missing = Object.fromEntries(
        Object.entries(implied).filter(
          ([member]) =>
            published[member] === undefined ||
            (member === 'type' && NUMERIC_TYPES.has(published.type)),
        ),
      );
      if (Object.keys(missing).length === 0) continue;
      Reflect.defineMetadata(
        MODEL_PROPERTIES,
        { ...published, ...missing },
        target,
        rule.propertyName,
      );
    }
  }
}
