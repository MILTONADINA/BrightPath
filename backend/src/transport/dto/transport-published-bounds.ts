import { getMetadataStorage } from 'class-validator';

const MODEL_PROPERTIES = 'swagger/apiModelProperties';
const PUBLISHED_KEY: Record<string, string> = {
  maxLength: 'maxLength',
  minLength: 'minLength',
  min: 'minimum',
  max: 'maximum',
};

/**
 * Publish, in the OpenAPI schema, every length and numeric bound the class
 * ENFORCES with class-validator, so the generated TypeScript and Dart clients
 * see the same limits as the server. The validator stays the single source:
 * a bound is copied only when the @ApiProperty does not already state it, and
 * the published value can never drift from the enforced one.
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
    )) {
      const key = PUBLISHED_KEY[rule.name ?? ''];
      const enforced = (rule.constraints ?? [])[0] as unknown;
      if (!key || typeof enforced !== 'number') continue;
      const target = cls.prototype as object;
      const published = Reflect.getMetadata(
        MODEL_PROPERTIES,
        target,
        rule.propertyName,
      ) as Record<string, unknown> | undefined;
      if (!published || published[key] !== undefined) continue;
      Reflect.defineMetadata(
        MODEL_PROPERTIES,
        { ...published, [key]: enforced },
        target,
        rule.propertyName,
      );
    }
  }
}
