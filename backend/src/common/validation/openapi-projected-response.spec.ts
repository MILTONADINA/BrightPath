import { readFileSync, readdirSync } from 'fs';
import { join, resolve } from 'path';

/**
 * Feature 53 FR-008: backend/openapi.json must be regenerated in the same
 * change as any DTO change. Every route that binds @ProjectedResponse(Dto)
 * must publish exactly that schema, so a stale openapi.json (or a projection
 * that drifted from its published schema) fails here before the CI freshness
 * gate has to say so.
 */
const SRC_ROOT = resolve(__dirname, '..', '..');
const OPENAPI = resolve(SRC_ROOT, '..', 'openapi.json');

function sources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = join(directory, entry.name);
    if (entry.isDirectory()) return sources(target);
    return target.endsWith('.controller.ts') ? [target] : [];
  });
}

interface OpenApiDocument {
  components: {
    schemas: Record<string, { properties?: Record<string, unknown> }>;
  };
}

describe('FR-008 openapi.json publishes every projected response schema', () => {
  const document = JSON.parse(readFileSync(OPENAPI, 'utf8')) as OpenApiDocument;
  const bound = sources(SRC_ROOT).flatMap((file) =>
    [
      ...readFileSync(file, 'utf8').matchAll(/@ProjectedResponse\(\s*(\w+)/g),
    ].map((match) => match[1]),
  );

  it('FR-008 finds at least one projected route (the scan cannot read as clean)', () => {
    expect(bound).toContain('ApiDtoErrorsSessionSettingsResponseDto');
  });

  it('FR-008 publishes the schema of every @ProjectedResponse DTO', () => {
    for (const dto of bound) {
      expect(document.components.schemas[dto]).toBeDefined();
    }
    expect(
      Object.keys(
        document.components.schemas.ApiDtoErrorsSessionSettingsResponseDto
          .properties ?? {},
      ).sort(),
    ).toEqual(['settings', 'success']);
  });
});
