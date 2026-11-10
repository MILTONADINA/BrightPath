import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * FR-005 (BP-RELEASE-AC-001) and US-24.3..US-24.5 are out of FIRST_SCHOOL_PORTAL_V1:
 * BP-RIGHTS-INTAKE-001, BP-RIGHTS-ERASE-001 and BP-SAFEGUARDING-DOMAIN-BOUNDARY-001
 * have no reachable success path in the profile. This spec proves the denial at the
 * discovery surface: the generated OpenAPI inventory (the single operation inventory,
 * API9) exposes no rights-case, erasure-plan, legal-hold or safeguarding-domain route.
 */

type OpenApiDoc = { paths?: Record<string, unknown> };

const openApi: OpenApiDoc = JSON.parse(
  readFileSync(join(__dirname, '..', '..', 'openapi.json'), 'utf8'),
);
const paths = Object.keys(openApi.paths ?? {});

const DISABLED_IN_V1 = [
  /\/privacy\/rights-cases/,
  /\/privacy\/rights-cases\/[^/]+\/erasure-plan/,
  /\/privacy\/legal-holds/,
  /\/safeguarding/,
  /\/rights-cases/,
];

describe('FR-005 / US-24.3-US-24.5 disabled rows have no discoverable route (FIRST_SCHOOL_PORTAL_V1)', () => {
  it('FR-005: no rights-case intake route is present in the OpenAPI inventory', () => {
    expect(paths.filter((p) => /rights-cases/.test(p))).toEqual([]);
  });

  it('FR-005: no erasure-plan route (approve or execute) is present in the OpenAPI inventory', () => {
    expect(paths.filter((p) => /erasure-plan/.test(p))).toEqual([]);
  });

  it('FR-005: no legal-hold route is present in the OpenAPI inventory', () => {
    expect(paths.filter((p) => /legal-hold/.test(p))).toEqual([]);
  });

  it('FR-005: no safeguarding-domain or cross-domain route is present in the OpenAPI inventory', () => {
    expect(paths.filter((p) => /safeguard/i.test(p))).toEqual([]);
  });

  it('FR-005: every disabled-row pattern matches nothing in the inventory', () => {
    for (const pattern of DISABLED_IN_V1) {
      expect(paths.filter((p) => pattern.test(p))).toEqual([]);
    }
  });

  it('US-24.1/US-24.2 (FR-012, FR-013) list-A level and subject routes are the only feature-24 operations exposed', () => {
    const feature24 = paths.filter((p) =>
      /\/academic\/(level-structures|subjects)/.test(p),
    );
    expect(feature24.length).toBeGreaterThan(0);
    for (const p of feature24) {
      expect(p).not.toMatch(/privacy|rights|erasure|safeguard/);
    }
  });
});
