import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ActiveReleaseProfile,
  UNSIGNED_EMPTY_RELEASE_PROFILE,
} from './active-release-profile';
import { collectOpenApiDescriptions } from './full-platform-coverage-claims.helper';
import {
  CLAIM_SCAN_BACKEND_ROOT,
  CLAIM_SCAN_DEFAULT_REPO_ROOT,
  CLAIM_SCAN_DOC_PATHS,
  CLAIM_SCAN_OPENAPI_PATH,
  enabledClaimTermsOf,
  loadDocClaimSources,
  loadOpenApiClaimSources,
  loadPortalStringClaimSources,
  portalStringPaths,
  scanAvailabilityClaims,
  scanCoverageResponseClaims,
} from './full-platform-coverage-claims.scan';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { FULL_PLATFORM_REGISTER_FAMILIES } from './full-platform-coverage-register.fixture';
import { FullPlatformCoverageService } from '../platform/full-platform-coverage.service';

const SIGNED_PRIMARY: ActiveReleaseProfile = {
  profileId: 'TEST-SIGNED-PRIMARY',
  signed: true,
  rows: [],
  admittedLevels: ['PRIMARY'],
};

function realOpenApi(): Record<string, unknown> {
  return JSON.parse(
    readFileSync(join(CLAIM_SCAN_BACKEND_ROOT, 'openapi.json'), 'utf8'),
  ) as Record<string, unknown>;
}

describe('feature 61 FR-004 availability-claim scan of real artifacts', () => {
  it('FR-004: the real backend/openapi.json yields no unsupported availability claim under the active profile', () => {
    const sources = loadOpenApiClaimSources();
    expect(sources.length).toBeGreaterThan(0);
    expect(
      sources.every((s) => s.source.startsWith(CLAIM_SCAN_OPENAPI_PATH)),
    ).toBe(true);
    expect(
      scanAvailabilityClaims(UNSIGNED_EMPTY_RELEASE_PROFILE, sources),
    ).toEqual([]);
  });

  it('FR-004: a seeded OpenAPI description claiming an unenabled country or institution type is reported', () => {
    const doc = realOpenApi();
    const info = (doc.info ?? {}) as Record<string, unknown>;
    doc.info = {
      ...info,
      description: 'BrightPath is now available for TVET colleges in Ghana.',
    };
    const findings = scanAvailabilityClaims(
      UNSIGNED_EMPTY_RELEASE_PROFILE,
      collectOpenApiDescriptions(doc, CLAIM_SCAN_OPENAPI_PATH),
    );
    expect(findings.map((f) => `${f.source}:${f.term}`).sort()).toEqual([
      `${CLAIM_SCAN_OPENAPI_PATH}.info.description:GH`,
      `${CLAIM_SCAN_OPENAPI_PATH}.info.description:college`,
      `${CLAIM_SCAN_OPENAPI_PATH}.info.description:tvet`,
    ]);
  });

  it('FR-004: only a signed profile enables a term, and only the exact admitted level', () => {
    const claim = [{ source: 'doc', text: 'Primary schools are supported.' }];
    expect(enabledClaimTermsOf(SIGNED_PRIMARY)).toEqual(['primary']);
    expect(scanAvailabilityClaims(SIGNED_PRIMARY, claim)).toEqual([]);
    const unsigned: ActiveReleaseProfile = { ...SIGNED_PRIMARY, signed: false };
    expect(enabledClaimTermsOf(unsigned)).toEqual([]);
    expect(scanAvailabilityClaims(unsigned, claim).map((f) => f.term)).toEqual([
      'primary',
    ]);
    expect(
      scanAvailabilityClaims(SIGNED_PRIMARY, [
        { source: 'doc', text: 'Secondary schools in Kenya are supported.' },
      ])
        .map((f) => f.term)
        .sort(),
    ).toEqual(['KE', 'secondary']);
  });

  it('FR-004: a roadmap mention or a refusal is not a claim', () => {
    const doc = {
      paths: {
        '/a': {
          get: {
            description:
              'The census counts pre-primary, TVET and postgraduate cells in Nigeria.',
          },
        },
        '/b': {
          get: {
            description:
              "This level is not available in your school's release.",
          },
        },
        '/c': {
          get: {
            summary:
              'University registration is a later tranche and is not supported yet.',
          },
        },
      },
    };
    expect(
      scanAvailabilityClaims(
        UNSIGNED_EMPTY_RELEASE_PROFILE,
        collectOpenApiDescriptions(doc),
      ),
    ).toEqual([]);
  });

  it('FR-004: the coverage census and family response shapes are scanned', () => {
    const census = {
      gate: 'OPEN',
      counts: {
        unmapped_required_outcome: 1,
        missing_country_institution_evidence: 0,
        required_cells: 0,
        evidenced_cells: 0,
      },
      openReasons: [
        'unmapped_outcomes:BP-TERTIARY:LATER_TRANCHE:1',
        'University registration is now live in Kenya.',
      ],
      page: { next: null },
      evaluatedAt: '2026-11-12T00:00:00.000Z',
      registerDigest: '0'.repeat(64),
    };
    expect(
      scanCoverageResponseClaims(UNSIGNED_EMPTY_RELEASE_PROFILE, census)
        .map((f) => `${f.source}:${f.term}`)
        .sort(),
    ).toEqual(['$.openReasons[1]:KE', '$.openReasons[1]:university']);
    const family = {
      familyId: 'BP-TERTIARY',
      state: 'LATER_TRANCHE',
      outstandingOutcome: 1,
      evidenceRefs: ['Supported in Ghana.'],
    };
    expect(
      scanCoverageResponseClaims(UNSIGNED_EMPTY_RELEASE_PROFILE, family).map(
        (f) => f.source,
      ),
    ).toEqual(['$.evidenceRefs[0]']);
  });

  it('FR-004: the coverage service withholds a response carrying an unsupported claim and serves a clean one', () => {
    const clean = new FullPlatformCoverageService(
      UNSIGNED_EMPTY_RELEASE_PROFILE,
      FULL_PLATFORM_REGISTER_FAMILIES,
    );
    expect(clean.census({}).gate).toBe('OPEN');
    const seeded = new FullPlatformCoverageService(
      UNSIGNED_EMPTY_RELEASE_PROFILE,
      [
        {
          familyId: 'BP-TERTIARY',
          state: 'LATER_TRANCHE',
          outstandingOutcomes: ['BP-TERTIARY-001'],
          evidenceRefs: ['Now available for universities in Ghana.'],
        },
      ],
    );
    let thrown: unknown;
    try {
      seeded.family('BP-TERTIARY');
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).code).toBe(ErrorCode.INTERNAL_ERROR);
  });

  // Whether every explicit doc path is readable decides which proof applies:
  // the full checkout reads them all; the canonical backend-only mount lacks
  // docs/ and must fail closed instead of returning a vacuously clean list.
  const docsMounted = CLAIM_SCAN_DOC_PATHS.every((p) =>
    existsSync(join(CLAIM_SCAN_DEFAULT_REPO_ROOT, p)),
  );
  const itWhereDocsMounted = docsMounted ? it : it.skip;
  const itWhereDocsAbsent = docsMounted ? it.skip : it;

  itWhereDocsAbsent(
    'FR-004: with the docs absent the loaders fail closed instead of returning an empty source list',
    () => {
      expect(portalStringPaths()).toHaveLength(35);
      expect(() => loadDocClaimSources()).toThrow();
      expect(() => loadPortalStringClaimSources()).toThrow();
    },
  );

  itWhereDocsMounted(
    'FR-004: the docs and portal-string loaders read only their bounded explicit path lists',
    () => {
      const paths = portalStringPaths();
      expect(paths).toHaveLength(35);
      const docs = loadDocClaimSources();
      expect(docs.map((d) => d.source)).toEqual([...CLAIM_SCAN_DOC_PATHS]);
      expect(docs.every((d) => d.text.length > 0)).toBe(true);
      const wordingGuide = docs.filter((d) => d.source.startsWith('docs/'));
      expect(
        scanAvailabilityClaims(UNSIGNED_EMPTY_RELEASE_PROFILE, wordingGuide),
      ).toEqual([]);

      const strings = loadPortalStringClaimSources();
      expect(strings.length).toBeGreaterThan(0);
      expect(
        strings.every((s) => paths.some((p) => s.source.startsWith(`${p}#`))),
      ).toBe(true);
      expect(
        scanAvailabilityClaims(UNSIGNED_EMPTY_RELEASE_PROFILE, strings),
      ).toEqual([]);
    },
  );
});
