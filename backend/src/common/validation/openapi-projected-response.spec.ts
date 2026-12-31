// INV-VERIFY-024-TOPOLOGY: Verifies AuthModule controller registration excludes the impersonation controller from the build.
// INV-VERIFY-024-CLASS: Enumerates every backend production source and asserts each ProjectedResponse binding is projected in the OpenAPI document.
import { readFileSync, readdirSync } from 'fs';
import { join, relative, resolve, sep } from 'path';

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

/**
 * Controllers deliberately left out of the compiled module graph, so their
 * routes and response schemas are not published. O-05-2 (DECIDED, features
 * 05/78/82): /auth/impersonation/* is absent from the release-1 build.
 */
const ABSENT_FROM_BUILD = new Set([
  'auth/auth-impersonation.controller.ts',
  // SEC-039: browser-safe support elevation, deliberately not registered in AuthModule (O-05-2).
  'auth/browser-support-elevation.controller.ts',
  // Deliberately not registered in CommercialPolicyModule (no register row yet).
  'commercial-policies/commercial-policy.controller.ts',
]);

/** The exported class name behind a local alias (`import { A as B }`). */
function importedName(text: string, local: string): string {
  const alias = new RegExp(`\\b(\\w+)\\s+as\\s+${local}\\b`).exec(text);
  return alias ? alias[1] : local;
}

interface OpenApiDocument {
  paths: Record<string, unknown>;
  components: {
    schemas: Record<string, { properties?: Record<string, unknown> }>;
  };
}

describe('FR-008 openapi.json publishes every projected response schema', () => {
  const document = JSON.parse(readFileSync(OPENAPI, 'utf8')) as OpenApiDocument;
  const bound = sources(SRC_ROOT)
    .filter(
      (file) =>
        !ABSENT_FROM_BUILD.has(relative(SRC_ROOT, file).split(sep).join('/')),
    )
    .flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      return [...text.matchAll(/@ProjectedResponse\(\s*(?:\w+\.)?(\w+)/g)].map(
        (match) => importedName(text, match[1]),
      );
    });

  it('BP-BLUEPRINT-0387-001 FR-008 exempts only a controller that is really absent from the build', () => {
    expect(
      Object.keys(document.paths).filter((path) =>
        path.includes('/auth/impersonation'),
      ),
    ).toEqual([]);
    const authModule = readFileSync(
      join(SRC_ROOT, 'auth', 'auth.module.ts'),
      'utf8',
    );
    expect(authModule).not.toMatch(/^\s*AuthImpersonationController,/m);
    const policyModule = readFileSync(
      join(SRC_ROOT, 'commercial-policies', 'commercial-policy.module.ts'),
      'utf8',
    );
    expect(policyModule).not.toMatch(
      /^\s*(controllers:|import .*\.controller')/m,
    );
  });

  it('BP-BLUEPRINT-0387-001 FR-008 finds at least one projected route (the scan cannot read as clean)', () => {
    expect(bound).toContain('ApiDtoErrorsSessionSettingsResponseDto');
  });

  it('BP-BLUEPRINT-0387-001 FR-008 publishes the schema of every @ProjectedResponse DTO', () => {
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
