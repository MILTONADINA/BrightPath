import { Controller, Get, Post, type INestApplication } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiProperty,
  DocumentBuilder,
  SwaggerModule,
} from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { join } from 'node:path';
import request = require('supertest');
import { detectApiAuthorityHandlerContractViolations } from './api-authority-handler-conformance.helper';
import {
  buildApiAuthorityInventory,
  diffApiAuthorityInventory,
} from './api-authority-inventory.builder';
import {
  API_AUTHORITY_REPORT_MAX_PAGE_SIZE,
  buildApiAuthorityInventoryReport,
  pageApiAuthorityInventoryReport,
} from './api-authority-inventory.report';
import { scanApiAuthorityControllerRoutes } from './api-authority-controller-routes.helper';
import {
  compareApiAuthorityReleaseDecision,
  type ApiAuthoritySignedReleaseDecision,
} from './api-authority-release-decision.helper';
import type {
  ApiAuthorityInventoryEvidence,
  ApiAuthorityOpenApiDocument,
} from './api-authority-inventory.types';

const ARTIFACT = 'artifact-digest-current';

class ApiAuthoritySeedWidgetDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

/** The handler of /seed/violating declares a widget but returns the wrong shape. */
@Controller('seed')
class ApiAuthoritySeedController {
  @Get('conforming')
  @ApiOkResponse({ type: ApiAuthoritySeedWidgetDto })
  conforming() {
    return { id: 'w-1', name: 'widget' };
  }

  @Get('violating')
  @ApiOkResponse({ type: ApiAuthoritySeedWidgetDto })
  violating() {
    return { id: 5 };
  }

  @Post('unobserved')
  @ApiOkResponse({ type: ApiAuthoritySeedWidgetDto })
  unobserved() {
    return { id: 'w-2', name: 'widget' };
  }
}

const emptyEvidence = (): ApiAuthorityInventoryEvidence => ({
  artifact_digest: ARTIFACT,
  behavior: [],
  release: [],
  handler_contract_violations: [],
});

const document = (): ApiAuthorityOpenApiDocument => ({
  paths: {
    '/api/v1/a': { get: { operationId: 'A_get', responses: {} } },
    '/api/v1/b': {
      get: { operationId: 'B_get', responses: {} },
      post: {
        operationId: 'B_post',
        requestBody: {
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/BodyDto' },
            },
          },
        },
        responses: {},
      },
    },
  },
});

describe('US-51.1 / FR-002 swagger-declared route with a violating handler', () => {
  let app: INestApplication;
  let swagger: ApiAuthorityOpenApiDocument;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ApiAuthoritySeedController],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    swagger = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('seed').build(),
    ) as unknown as ApiAuthorityOpenApiDocument;
  });

  afterAll(async () => {
    await app.close();
  });

  async function observe(path: string) {
    const res = await request(app.getHttpServer()).get(path);
    return { method: 'get', path, status: res.status, body: res.body };
  }

  it('US-51.1 lists the seeded violating route as schema-present with behavior and release evidence not current', async () => {
    const observed = [await observe('/seed/violating')];
    const violations = detectApiAuthorityHandlerContractViolations(
      swagger,
      observed,
    );
    expect(violations).toEqual(['GET /seed/violating']);

    const entries = buildApiAuthorityInventory(swagger, {
      artifact_digest: ARTIFACT,
      // Even a passing, artifact-bound test record cannot make it current.
      behavior: [
        {
          operation_key: 'GET /seed/violating',
          passed: true,
          artifact_digest: ARTIFACT,
        },
      ],
      release: [
        {
          operation_key: 'GET /seed/violating',
          chain_complete: true,
          artifact_digest: ARTIFACT,
        },
      ],
      handler_contract_violations: violations,
    });
    const entry = entries.find(
      (e) => e.operation_key === 'GET /seed/violating',
    );
    expect(entry?.schema_present.current).toBe(true);
    expect(entry?.dto_names).toContain('ApiAuthoritySeedWidgetDto');
    expect(entry?.behavior_evidence_current).toMatchObject({
      current: false,
      reason: 'HANDLER_CONTRACT_VIOLATION',
    });
    expect(entry?.release_evidence_current).toMatchObject({
      current: false,
      reason: 'HANDLER_CONTRACT_VIOLATION',
    });
    // No field of an entry reads as "works" or "released".
    expect(Object.keys(entry ?? {}).join(' ')).not.toMatch(
      /works|released|complete|available|approved|ready/,
    );
  });

  it('SC-001 a conforming handler is not behavior-complete from schema presence alone', async () => {
    const observed = [await observe('/seed/conforming')];
    expect(
      detectApiAuthorityHandlerContractViolations(swagger, observed),
    ).toEqual([]);
    const entries = buildApiAuthorityInventory(swagger, emptyEvidence());
    const entry = entries.find(
      (e) => e.operation_key === 'GET /seed/conforming',
    );
    expect(entry?.schema_present.current).toBe(true);
    expect(entry?.behavior_evidence_current.reason).toBe('NO_EVIDENCE');
    expect(entry?.release_evidence_current.current).toBe(false);
  });

  it('FR-002 an undeclared response status is a contract violation', () => {
    expect(
      detectApiAuthorityHandlerContractViolations(swagger, [
        { method: 'get', path: '/seed/conforming', status: 418, body: {} },
      ]),
    ).toEqual(['GET /seed/conforming']);
  });
});

describe('FR-002 inventory entries carry three independent facts', () => {
  it('FR-002 every OpenAPI operation yields one entry with schema_present only', () => {
    const entries = buildApiAuthorityInventory(document(), emptyEvidence());
    expect(entries.map((e) => e.operation_key)).toEqual([
      'GET /api/v1/a',
      'GET /api/v1/b',
      'POST /api/v1/b',
    ]);
    for (const entry of entries) {
      expect(entry.schema_present).toEqual({
        current: true,
        reason: 'CURRENT',
        artifact_binding: ARTIFACT,
      });
      expect(entry.behavior_evidence_current.current).toBe(false);
      expect(entry.release_evidence_current.current).toBe(false);
    }
    expect(entries[2].dto_names).toEqual(['BodyDto']);
  });

  it('FR-002 behavior evidence is current only when passing and bound to this artifact', () => {
    const base = emptyEvidence();
    const key = 'GET /api/v1/a';
    const reason = (behavior: ApiAuthorityInventoryEvidence['behavior']) =>
      buildApiAuthorityInventory(document(), { ...base, behavior })[0]
        .behavior_evidence_current;
    expect(
      reason([{ operation_key: key, passed: true, artifact_digest: ARTIFACT }])
        .current,
    ).toBe(true);
    expect(
      reason([{ operation_key: key, passed: false, artifact_digest: ARTIFACT }])
        .reason,
    ).toBe('EVIDENCE_FAILED');
    expect(
      reason([{ operation_key: key, passed: true, artifact_digest: 'older' }])
        .reason,
    ).toBe('EVIDENCE_BOUND_TO_OTHER_ARTIFACT');
    // A failing record wins over a passing one for the same key.
    expect(
      reason([
        { operation_key: key, passed: true, artifact_digest: ARTIFACT },
        { operation_key: key, passed: false, artifact_digest: ARTIFACT },
      ]).current,
    ).toBe(false);
  });

  it('FR-002 release evidence needs behavior evidence and the whole chain, and is never inferred from behavior', () => {
    const key = 'GET /api/v1/a';
    const behavior = [
      { operation_key: key, passed: true, artifact_digest: ARTIFACT },
    ];
    const only = buildApiAuthorityInventory(document(), {
      ...emptyEvidence(),
      behavior,
    })[0];
    expect(only.behavior_evidence_current.current).toBe(true);
    expect(only.release_evidence_current).toMatchObject({
      current: false,
      reason: 'NO_EVIDENCE',
    });

    const partial = buildApiAuthorityInventory(document(), {
      ...emptyEvidence(),
      behavior,
      release: [
        {
          operation_key: key,
          chain_complete: false,
          artifact_digest: ARTIFACT,
        },
      ],
    })[0];
    expect(partial.release_evidence_current.reason).toBe('CHAIN_INCOMPLETE');

    const orphan = buildApiAuthorityInventory(document(), {
      ...emptyEvidence(),
      release: [
        { operation_key: key, chain_complete: true, artifact_digest: ARTIFACT },
      ],
    })[0];
    expect(orphan.release_evidence_current.reason).toBe('BEHAVIOR_NOT_CURRENT');

    const full = buildApiAuthorityInventory(document(), {
      ...emptyEvidence(),
      behavior,
      release: [
        { operation_key: key, chain_complete: true, artifact_digest: ARTIFACT },
      ],
    })[0];
    expect(full.release_evidence_current.current).toBe(true);
  });

  it('FR-002 reports a swagger/controller mismatch in both directions instead of merging', () => {
    const entries = buildApiAuthorityInventory(document(), emptyEvidence());
    expect(
      diffApiAuthorityInventory(entries, [
        'GET /api/v1/a',
        'GET /api/v1/b',
        'GET /api/v1/c',
      ]),
    ).toEqual([
      {
        operation_key: 'GET /api/v1/c',
        kind: 'IN_CONTROLLER_GRAPH_NOT_IN_OPENAPI',
      },
      {
        operation_key: 'POST /api/v1/b',
        kind: 'IN_OPENAPI_NOT_IN_CONTROLLER_GRAPH',
      },
    ]);
  });

  it('FR-002 the controller scan derives route keys from the controller graph', () => {
    const scan = scanApiAuthorityControllerRoutes(join(__dirname, '..', '..'));
    expect(scan.unsupported).toEqual([]);
    expect(scan.routeKeys).toContain('POST /api/v1/auth/web-session/login');
    expect(scan.routeKeys.length).toBeGreaterThan(500);
  });
});

describe('FR-003 release decision comparison fails closed', () => {
  const decision = (
    over: Partial<ApiAuthoritySignedReleaseDecision['payload']> = {},
  ): ApiAuthoritySignedReleaseDecision => ({
    payload: {
      decision_id: 'decision-1',
      artifact_digest: ARTIFACT,
      admitted_operation_keys: ['GET /api/v1/a'],
      denied_operation_keys: [],
      ...over,
    },
    signature: 'sig',
  });
  const entries = () => buildApiAuthorityInventory(document(), emptyEvidence());
  const admissionOf = (
    signed: ApiAuthoritySignedReleaseDecision | null,
    verifier?: Parameters<typeof compareApiAuthorityReleaseDecision>[3],
  ) =>
    Object.fromEntries(
      compareApiAuthorityReleaseDecision(
        entries(),
        ARTIFACT,
        signed,
        verifier,
      ).admissions.map((a) => [a.operation_key, a.admission]),
    );

  it('FR-003 with no signed decision every route is denied (ADR-007 not accepted)', () => {
    expect(Object.values(admissionOf(null))).toEqual([
      'DENIED_NO_SIGNED_DECISION',
      'DENIED_NO_SIGNED_DECISION',
      'DENIED_NO_SIGNED_DECISION',
    ]);
  });

  it('FR-003 the default verifier rejects even a well-formed decision', () => {
    expect(admissionOf(decision())['GET /api/v1/a']).toBe(
      'DENIED_NO_SIGNED_DECISION',
    );
  });

  it('FR-003 a verified decision admits only its own routes; a route absent from it is denied', () => {
    const admissions = admissionOf(decision(), () => true);
    expect(admissions['GET /api/v1/a']).toBe(
      'ADMITTED_BY_SIGNED_RELEASE_DECISION',
    );
    expect(admissions['GET /api/v1/b']).toBe('DENIED_NOT_IN_RELEASE_DECISION');
    expect(admissions['POST /api/v1/b']).toBe('DENIED_NOT_IN_RELEASE_DECISION');
  });

  it('FR-003 a throwing verifier or a malformed payload is no decision', () => {
    expect(
      admissionOf(decision(), () => {
        throw new Error('bad signature');
      })['GET /api/v1/a'],
    ).toBe('DENIED_NO_SIGNED_DECISION');
    const malformed = decision({
      admitted_operation_keys: 'GET /api/v1/a' as unknown as string[],
    });
    expect(admissionOf(malformed, () => true)['GET /api/v1/a']).toBe(
      'DENIED_NO_SIGNED_DECISION',
    );
  });

  it('FR-003 a decision bound to another artifact admits nothing', () => {
    expect(
      admissionOf(decision({ artifact_digest: 'older' }), () => true)[
        'GET /api/v1/a'
      ],
    ).toBe('DENIED_DECISION_ARTIFACT_MISMATCH');
  });

  it('FR-003 a route both admitted and denied is contradictory metadata and denied', () => {
    const contradictory = decision({
      denied_operation_keys: ['GET /api/v1/a'],
    });
    const result = compareApiAuthorityReleaseDecision(
      entries(),
      ARTIFACT,
      contradictory,
      () => true,
    );
    expect(
      result.admissions.find((a) => a.operation_key === 'GET /api/v1/a')
        ?.admission,
    ).toBe('DENIED_CONTRADICTORY_METADATA');
    expect(result.findings).toContainEqual({
      operation_key: 'GET /api/v1/a',
      kind: 'ADMITTED_AND_DENIED',
    });
  });

  it('FR-003 a decision admitting a route absent from the inventory is reported', () => {
    const result = compareApiAuthorityReleaseDecision(
      entries(),
      ARTIFACT,
      decision({ admitted_operation_keys: ['GET /api/v1/ghost'] }),
      () => true,
    );
    expect(result.findings).toEqual([
      {
        operation_key: 'GET /api/v1/ghost',
        kind: 'ADMITTED_BUT_ABSENT_FROM_INVENTORY',
      },
    ]);
  });

  it('FR-003 missing operation metadata and duplicate operation ids are denied even when listed as admitted', () => {
    const doc: ApiAuthorityOpenApiDocument = {
      paths: {
        '/x': { get: { responses: {} } },
        '/y': { get: { operationId: 'Dup', responses: {} } },
        '/z': { get: { operationId: 'Dup', responses: {} } },
      },
    };
    const inventory = buildApiAuthorityInventory(doc, emptyEvidence());
    const result = compareApiAuthorityReleaseDecision(
      inventory,
      ARTIFACT,
      decision({ admitted_operation_keys: ['GET /x', 'GET /y', 'GET /z'] }),
      () => true,
    );
    expect(result.admissions).toEqual([
      { operation_key: 'GET /x', admission: 'DENIED_MISSING_METADATA' },
      { operation_key: 'GET /y', admission: 'DENIED_CONTRADICTORY_METADATA' },
      { operation_key: 'GET /z', admission: 'DENIED_CONTRADICTORY_METADATA' },
    ]);
  });

  it('FR-003 the report carries a per-route admission, mismatches and a stable digest, paged at 100', () => {
    const input = {
      document: document(),
      evidence: emptyEvidence(),
      controllerRouteKeys: ['GET /api/v1/a'],
      decision: decision(),
    };
    const report = buildApiAuthorityInventoryReport(input);
    expect(
      report.entries.every((e) => e.admission === 'DENIED_NO_SIGNED_DECISION'),
    ).toBe(true);
    expect(report.mismatches).toHaveLength(2);
    expect(buildApiAuthorityInventoryReport(input).report_digest).toBe(
      report.report_digest,
    );
    expect(
      buildApiAuthorityInventoryReport({ ...input, controllerRouteKeys: null })
        .report_digest,
    ).not.toBe(report.report_digest);

    const many: ApiAuthorityOpenApiDocument = { paths: {} };
    for (let i = 0; i < 250; i += 1) {
      many.paths![`/p${String(i).padStart(3, '0')}`] = {
        get: { operationId: `P_${i}`, responses: {} },
      };
    }
    const big = buildApiAuthorityInventoryReport({ ...input, document: many });
    const page = pageApiAuthorityInventoryReport(big, 3, 9999);
    expect(page.page_size).toBe(API_AUTHORITY_REPORT_MAX_PAGE_SIZE);
    expect(page.entries).toHaveLength(50);
    expect(page.total).toBe(250);
  });
});
