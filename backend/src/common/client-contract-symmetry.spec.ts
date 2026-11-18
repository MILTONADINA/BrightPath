// Feature 35 rows US-35.4, FR-011, FR-012 (client contract symmetry).
// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  type FreshnessInput,
  type OpenApiDocument,
  compareWireSemantics,
  evaluateClientContract,
  evaluateContractFreshness,
  fixtureDecodes,
} from './client-contract-symmetry.helper';
import { sha256Digest } from './graph-surface-contracts-policy-helper';

const OLD_DOC: OpenApiDocument = {
  paths: {
    '/students': {
      get: {
        operationId: 'StudentsController_list',
        parameters: [{ name: 'cursor', in: 'query', required: false }],
        responses: {
          '200': {
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StudentPage' },
              },
            },
          },
        },
      },
      post: {
        operationId: 'StudentsController_create',
        requestBody: {
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateStudentDto' },
            },
          },
        },
        responses: {
          '201': {
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Student' },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Student: {
        type: 'object',
        required: ['id', 'status'],
        properties: {
          id: { type: 'string' },
          status: { type: 'string', enum: ['active', 'withdrawn'] },
          nickname: { type: 'string', nullable: true },
        },
      },
      StudentPage: {
        type: 'object',
        required: ['items'],
        properties: {
          items: {
            type: 'array',
            items: { $ref: '#/components/schemas/Student' },
          },
          nextCursor: { type: 'string', nullable: true },
        },
      },
      CreateStudentDto: {
        type: 'object',
        required: ['name'],
        properties: { name: { type: 'string' } },
      },
    },
  },
};

const clone = (d: OpenApiDocument): OpenApiDocument =>
  JSON.parse(JSON.stringify(d)) as OpenApiDocument;
const OPENAPI = sha256Digest('openapi-v1');
const TS_TREE = sha256Digest('ts-tree');
const DART_TREE = sha256Digest('dart-tree');
const PINS = [
  {
    language: 'typescript' as const,
    generator: 'brightpath-shared-derive',
    version: '1.0.0',
  },
  {
    language: 'dart' as const,
    generator: 'openapi-generator',
    version: '7.20.0',
  },
];
const freshInput = (over: Partial<FreshnessInput> = {}): FreshnessInput => ({
  checkedInOpenapiDigest: OPENAPI,
  exportedOpenapiDigest: OPENAPI,
  pins: PINS,
  projections: [
    {
      language: 'typescript',
      sourceOpenapiDigest: OPENAPI,
      generator: 'brightpath-shared-derive',
      generatorVersion: '1.0.0',
      checkedInDigest: TS_TREE,
      reproducedDigest: TS_TREE,
    },
    {
      language: 'dart',
      sourceOpenapiDigest: OPENAPI,
      generator: 'openapi-generator',
      generatorVersion: '7.20.0',
      checkedInDigest: DART_TREE,
      reproducedDigest: DART_TREE,
    },
  ],
  ...over,
});

describe('BPA-SURFACE-CONTRACTS D3', () => {
  it('BP-CLIENT-CONTRACT-SYMMETRY-AC-001: DTO change without regeneration fails, regeneration preserves semantics', () => {
    expect(evaluateContractFreshness(freshInput()).fresh).toBe(true);

    // DTO altered, OpenAPI exported, TS projection not refreshed.
    const NEW_OPENAPI = sha256Digest('openapi-v2');
    const stale = evaluateContractFreshness(
      freshInput({
        checkedInOpenapiDigest: NEW_OPENAPI,
        exportedOpenapiDigest: NEW_OPENAPI,
      }),
    );
    expect(stale.fresh).toBe(false);
    expect(stale.findings.map((f) => f.subject)).toEqual([
      'typescript:source',
      'dart:source',
    ]);

    // Both regenerated from the new source; additive DTO change only.
    const newDoc = clone(OLD_DOC);
    newDoc.components!.schemas!.Student.properties!.house = { type: 'string' };
    const regenerated = freshInput({
      checkedInOpenapiDigest: NEW_OPENAPI,
      exportedOpenapiDigest: NEW_OPENAPI,
      projections: freshInput().projections.map((p) => ({
        ...p,
        sourceOpenapiDigest: NEW_OPENAPI,
      })),
    });
    const verdict = evaluateClientContract(regenerated, OLD_DOC, newDoc);
    expect(verdict.passes).toBe(true);
    expect(verdict.operationSetDigest).toMatch(/^sha256:[0-9a-f]{64}$/);

    const oldFixture = {
      items: [{ id: 's1', status: 'active', nickname: null }],
      nextCursor: null,
    };
    const page = { $ref: '#/components/schemas/StudentPage' };
    expect(fixtureDecodes(OLD_DOC, page, oldFixture)).toBe(true);
    expect(fixtureDecodes(newDoc, page, oldFixture)).toBe(true);
  });
});

describe('FR-011 both projections reproduced by the pinned generator from one OpenAPI', () => {
  it('fails on stale OpenAPI export, generator drift, missing projection and hand edits', () => {
    expect(
      evaluateContractFreshness(
        freshInput({ exportedOpenapiDigest: sha256Digest('dto-changed') }),
      ).findings[0].reason,
    ).toBe('contract_openapi_stale');
    const drift = freshInput();
    const drifted = {
      ...drift,
      projections: drift.projections.map((p) =>
        p.language === 'dart' ? { ...p, generatorVersion: '7.21.0' } : p,
      ),
    };
    expect(
      evaluateContractFreshness(drifted).findings.map((f) => f.reason),
    ).toEqual(['contract_generator_drift']);
    expect(
      evaluateContractFreshness({
        ...drift,
        projections: drift.projections.slice(0, 1),
      }).findings[0],
    ).toEqual({ reason: 'contract_projection_missing', subject: 'dart' });
    const edited = {
      ...drift,
      projections: drift.projections.map((p) =>
        p.language === 'typescript'
          ? { ...p, checkedInDigest: sha256Digest('hand-edit') }
          : p,
      ),
    };
    expect(evaluateContractFreshness(edited).findings).toEqual([
      { reason: 'contract_projection_stale', subject: 'typescript:tree' },
    ]);
  });
});

describe('FR-012 unchanged operations keep wire semantics for old clients', () => {
  it('flags newly required input, dropped/retyped output and widened enums', () => {
    const d = clone(OLD_DOC);
    d.components!.schemas!.CreateStudentDto.required = ['name', 'dob'];
    d.components!.schemas!.CreateStudentDto.properties!.dob = {
      type: 'string',
    };
    delete d.components!.schemas!.Student.properties!.nickname;
    d.components!.schemas!.Student.properties!.status = {
      type: 'string',
      enum: ['active', 'withdrawn', 'archived'],
    };
    const details = compareWireSemantics(OLD_DOC, d).map(
      (c) => `${c.operationId} ${c.detail}`,
    );
    expect(details).toEqual(
      expect.arrayContaining([
        'StudentsController_create request newly requires dob!',
        'StudentsController_list response 200 drops items[].nickname',
        'StudentsController_create response 201 drops nickname',
      ]),
    );
    expect(
      details.some((x) => x.includes('status') && x.includes('archived')),
    ).toBe(true);
  });

  it('allows additive optional fields and narrowed response enums', () => {
    const d = clone(OLD_DOC);
    d.components!.schemas!.Student.properties!.status = {
      type: 'string',
      enum: ['active'],
    };
    d.components!.schemas!.CreateStudentDto.properties!.note = {
      type: 'string',
    };
    expect(compareWireSemantics(OLD_DOC, d)).toEqual([]);
  });

  it('old-client fixture missing a required field does not decode', () => {
    expect(
      fixtureDecodes(
        OLD_DOC,
        { $ref: '#/components/schemas/Student' },
        { id: 'x' },
      ),
    ).toBe(false);
    expect(
      fixtureDecodes(
        OLD_DOC,
        { $ref: '#/components/schemas/Student' },
        { id: 'x', status: 'gone' },
      ),
    ).toBe(false);
  });
});

describe('US-35.4 one versioned wire contract for both client languages', () => {
  it('a DTO altered without regeneration fails; regenerating both passes and old fixtures still decode', () => {
    const changed = sha256Digest('openapi-dto-altered');
    expect(
      evaluateContractFreshness(freshInput({ exportedOpenapiDigest: changed }))
        .fresh,
    ).toBe(false);
    const regen = freshInput({
      checkedInOpenapiDigest: changed,
      exportedOpenapiDigest: changed,
      projections: freshInput().projections.map((p) => ({
        ...p,
        sourceOpenapiDigest: changed,
      })),
    });
    expect(evaluateClientContract(regen, OLD_DOC, clone(OLD_DOC)).passes).toBe(
      true,
    );
    expect(
      fixtureDecodes(
        OLD_DOC,
        { $ref: '#/components/schemas/Student' },
        { id: 's', status: 'withdrawn' },
      ),
    ).toBe(true);
  });
});
