import { existsSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { scanControllerRoutes } from '../testing/controller-route-scan';
import { evaluateApiDtoErrorsOperationPolicy } from '../graph-api-dto-errors-policy-helper';
import { AUTHORITY_FIELD_DENYLIST_VERSION } from './authority-field-denylist';

/**
 * Feature 53 FR-001 / SC-004: scans 100 percent of controller routes and asks
 * the D2 policy verdict whether each binds a request DTO and an explicit
 * response schema. Legacy gaps are a closed ratchet (JSON baseline): a NEW
 * route without either fails; a baseline entry that is now compliant also
 * fails so the list only shrinks.
 *
 * Regenerate after paying debt down:  BP_WRITE_DTO_BASELINES=1 npx jest <this file>
 */
const SRC_ROOT = resolve(__dirname, '..', '..');
const BASELINE = resolve(__dirname, 'controller-contract-baseline.json');
const WRITE = process.env.BP_WRITE_DTO_BASELINES === '1';
const MIN_ROUTES = 1500;
const MIN_CONTROLLER_FILES = 400;

const routes = scanControllerRoutes(SRC_ROOT);

const verdicts = routes.map((route) => ({
  route,
  verdict: evaluateApiDtoErrorsOperationPolicy({
    operationId: route.id,
    takesBody: route.hasBodyParameter,
    requestDto: route.bodyTypeName,
    hasResponseSchema: route.hasResponseSchema,
    authorityDenylistVersion: AUTHORITY_FIELD_DENYLIST_VERSION,
  }),
}));

const current = verdicts.flatMap(({ route, verdict }) =>
  verdict.violations.map((violation) => `${violation}::${route.id}`),
);

function readBaseline(): string[] {
  if (!existsSync(BASELINE)) return [];
  return (JSON.parse(readFileSync(BASELINE, 'utf8')) as { entries: string[] })
    .entries;
}

describe('FR-001 every route binds a request DTO and a response schema', () => {
  it('BP-BLUEPRINT-0387-001 FR-001 scans every controller route (a parser regression cannot read as clean)', () => {
    expect(routes.length).toBeGreaterThanOrEqual(MIN_ROUTES);
    expect(
      new Set(routes.map((route) => route.file)).size,
    ).toBeGreaterThanOrEqual(MIN_CONTROLLER_FILES);
  });

  it('BP-BLUEPRINT-0387-001 FR-001 binds every request body to a named validation class (never baselined)', () => {
    const offenders = current.filter((entry) =>
      entry.startsWith('REQUEST_DTO_MISSING::'),
    );
    expect(offenders).toEqual([]);
  });

  it('BP-BLUEPRINT-0387-001 FR-001 SC-004 introduces no new route without a request DTO or explicit response schema', () => {
    if (WRITE) {
      writeFileSync(
        BASELINE,
        `${JSON.stringify(
          {
            note: 'Legacy routes without an explicit response schema or request DTO (feature 53 FR-001). May only shrink.',
            entries: current,
          },
          null,
          1,
        )}\n`,
      );
    }
    const known = new Set(readBaseline());
    expect(current.filter((entry) => !known.has(entry))).toEqual([]);
  });

  it('BP-BLUEPRINT-0387-001 FR-001 drops baseline entries once the route is compliant (ratchet only shrinks)', () => {
    const live = new Set(current);
    expect(readBaseline().filter((entry) => !live.has(entry))).toEqual([]);
  });

  it('BP-BLUEPRINT-0387-001 FR-006 recognises routes that project onto their response DTO (enforcement for every route is an open owner question)', () => {
    const projected = routes.filter((route) => route.projectsResponse);
    expect(projected.map((route) => route.id)).toEqual(
      expect.arrayContaining([
        'auth/auth-session.controller.ts::AuthSessionController.updateSessionSettings',
        'auth/auth.controller.ts::AuthController.getCurrentUserRoles',
        'app-version/app-version.controller.ts::AppVersionController.versionCheck',
      ]),
    );
  });

  it('BP-BLUEPRINT-0387-001 FR-001 the verdict can fail: a synthetic route without a schema is inadmissible', () => {
    const synthetic = evaluateApiDtoErrorsOperationPolicy({
      operationId: 'synthetic',
      takesBody: true,
      requestDto: 'any',
      hasResponseSchema: false,
      authorityDenylistVersion: AUTHORITY_FIELD_DENYLIST_VERSION,
    });
    expect(synthetic.admissible).toBe(false);
  });
});
