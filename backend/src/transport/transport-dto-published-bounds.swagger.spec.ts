import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { getMetadataStorage } from 'class-validator';

/**
 * Every length and numeric bound a transport DTO ENFORCES (class-validator)
 * must also be PUBLISHED (@ApiProperty), or the generated TypeScript and Dart
 * clients see an unbounded string/number. No Nest swagger plugin is configured,
 * so nothing is inferred: this audits every exported transport DTO class.
 */
const PUBLISHED_KEY: Record<string, string> = {
  maxLength: 'maxLength',
  minLength: 'minLength',
  min: 'minimum',
  max: 'maximum',
};
const MODEL_PROPERTIES = 'swagger/apiModelProperties';
const dtoDir = join(__dirname, 'dto');

function dtoClasses(): Array<[string, new () => object]> {
  const found: Array<[string, new () => object]> = [];
  for (const file of readdirSync(dtoDir)) {
    if (!file.endsWith('.ts') || file.endsWith('.spec.ts')) continue;
    const mod = require(join(dtoDir, file)) as Record<string, unknown>;
    for (const [name, value] of Object.entries(mod)) {
      if (typeof value === 'function' && /Dto$/.test(name)) {
        found.push([`${file}:${name}`, value as new () => object]);
      }
    }
  }
  return found;
}

function unpublishedBounds(cls: new () => object): string[] {
  const gaps: string[] = [];
  const metas = getMetadataStorage().getTargetValidationMetadatas(
    cls,
    '',
    false,
    false,
  );
  for (const m of metas) {
    const key = PUBLISHED_KEY[m.name ?? ''];
    const enforced = (m.constraints ?? [])[0] as unknown;
    if (!key || typeof enforced !== 'number') continue;
    const published = Reflect.getMetadata(
      MODEL_PROPERTIES,
      cls.prototype,
      m.propertyName,
    ) as Record<string, unknown> | undefined;
    if (published?.[key] !== enforced) {
      gaps.push(
        `${m.propertyName}.${key}: enforced ${String(enforced)}, published ${String(published?.[key])}`,
      );
    }
  }
  return gaps;
}

describe('transport DTOs publish every enforced bound', () => {
  const classes = dtoClasses();

  it('finds the transport DTO classes', () => {
    expect(classes.length).toBeGreaterThan(40);
  });

  it.each(classes)('%s', (_name, cls) => {
    expect(unpublishedBounds(cls)).toEqual([]);
  });
});
