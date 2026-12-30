import { ErrorCode } from '../common/errors/error-codes';
import {
  IMPORT_MAPPING_READ_CEILING,
  evaluateImport,
  importDigest,
  importRefusal,
  refusalFromAuditFacts,
} from './provider-data-exchange-import.helper';

const scope = { tenantId: 't-1', organizationId: 's-1' };
const rec = (o: object = {}): any => ({
  match_basis: 'verified_identifier',
  external_id: 'X1',
  record_date: '2026-03-10T00:00:00Z',
  ...o,
});
const mapRow = (o: object = {}) => ({
  internal_id: 'L1',
  external_id: 'X1',
  connection: 'reg',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
  provenance: 'letter',
  ...o,
});
const prismaWith = (rows: object[]): any => ({
  identifier_mappings: { findMany: jest.fn().mockResolvedValue(rows) },
});
const dtoOf = (records: object[], o: object = {}): any => ({
  intent_id: 'i-1',
  connection: 'reg',
  kind: 'exam_result',
  records,
  ...o,
});

describe('importDigest', () => {
  it('ignores property order and depends on content', () => {
    const a = importDigest(dtoOf([{ a: 1, b: 2 }]));
    expect(importDigest(dtoOf([{ b: 2, a: 1 }]))).toBe(a);
    expect(importDigest(dtoOf([{ a: 1, b: 3 }]))).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('evaluateImport', () => {
  it('flags name-keyed records as ambiguous without reading mappings', async () => {
    const prisma = prismaWith([]);
    const out = await evaluateImport(
      prisma,
      scope,
      dtoOf([rec({ match_basis: 'name' })]),
    );
    expect(out.code).toBe(ErrorCode.AMBIGUOUS_IDENTITY);
    expect(out.ambiguous).toBe(1);
    expect(out.corrections[0]).toMatchObject({
      index: 0,
      field: 'match_basis',
      reason: 'name_never_selects',
    });
    expect(prisma.identifier_mappings.findMany).not.toHaveBeenCalled();
  });

  it('flags a verified record without external id as unmapped', async () => {
    const out = await evaluateImport(
      prismaWith([]),
      scope,
      dtoOf([rec({ external_id: undefined })]),
    );
    expect(out.code).toBe(ErrorCode.IDENTITY_MAPPING_REQUIRED);
    expect(out.corrections[0]).toMatchObject({
      field: 'external_id',
      reason: 'missing',
    });
  });

  it('scopes the mapping read to tenant, school and connection with de-duplicated ids', async () => {
    const prisma = prismaWith([]);
    await evaluateImport(
      prisma,
      scope,
      dtoOf([rec(), rec(), rec({ external_id: 'X2' })]),
    );
    expect(prisma.identifier_mappings.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't-1',
          organization_id: 's-1',
          connection: 'reg',
          external_id: { in: ['X1', 'X2'] },
        },
        take: IMPORT_MAPPING_READ_CEILING,
      }),
    );
  });

  it('flags an unmapped identifier', async () => {
    const out = await evaluateImport(prismaWith([]), scope, dtoOf([rec()]));
    expect(out).toMatchObject({
      code: ErrorCode.IDENTITY_MAPPING_REQUIRED,
      unmapped: 1,
    });
    expect(out.corrections[0].reason).toBe(
      'no_verified_mapping_on_record_date',
    );
  });

  it('ignores a mapping not effective on the record date', async () => {
    const out = await evaluateImport(
      prismaWith([mapRow({ effective_to: new Date('2026-02-01T00:00:00Z') })]),
      scope,
      dtoOf([rec()]),
    );
    expect(out.unmapped).toBe(1);
    const early = await evaluateImport(
      prismaWith([
        mapRow({ effective_from: new Date('2026-04-01T00:00:00Z') }),
      ]),
      scope,
      dtoOf([rec()]),
    );
    expect(early.unmapped).toBe(1);
  });

  it('flags an identifier mapping to several learners', async () => {
    const out = await evaluateImport(
      prismaWith([mapRow(), mapRow({ internal_id: 'L2' })]),
      scope,
      dtoOf([rec()]),
    );
    expect(out).toMatchObject({
      code: ErrorCode.AMBIGUOUS_IDENTITY,
      ambiguous: 1,
    });
    expect(out.corrections[0].reason).toBe('maps_to_several_learners');
  });

  it('fails closed to ambiguous when the mapping read hits its ceiling', async () => {
    const rows = Array.from({ length: IMPORT_MAPPING_READ_CEILING }, () =>
      mapRow(),
    );
    const out = await evaluateImport(prismaWith(rows), scope, dtoOf([rec()]));
    expect(out).toMatchObject({
      code: ErrorCode.AMBIGUOUS_IDENTITY,
      ambiguous: 1,
    });
  });

  it('never admits an exact match: no import connection exists', async () => {
    const out = await evaluateImport(
      prismaWith([mapRow()]),
      scope,
      dtoOf([rec()]),
    );
    expect(out).toMatchObject({
      code: ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED,
      exact: 1,
    });
    expect(out.corrections[0].reason).toBe('import_connection_not_admitted');
    expect(out.message).toContain('nothing was posted');
  });

  it('marks exact ledger entries as never auto-posted', async () => {
    const out = await evaluateImport(
      prismaWith([mapRow()]),
      scope,
      dtoOf([rec()], { kind: 'ledger_entry' }),
    );
    expect(out.corrections[0].reason).toBe('ledger_entry_never_auto_posted');
  });

  it('ambiguity outranks unmapped in a mixed file', async () => {
    const out = await evaluateImport(
      prismaWith([]),
      scope,
      dtoOf([rec(), rec({ match_basis: 'text_reference' })]),
    );
    expect(out).toMatchObject({
      code: ErrorCode.AMBIGUOUS_IDENTITY,
      ambiguous: 1,
      unmapped: 1,
    });
  });
});

describe('refusals', () => {
  it('importRefusal is never persisted and carries the corrections', () => {
    const err = importRefusal(
      { intent_id: 'i', kind: 'exam_result' } as any,
      ErrorCode.AMBIGUOUS_IDENTITY,
      'm',
      [
        {
          index: 0,
          field: 'f',
          reason: 'r',
          code: ErrorCode.AMBIGUOUS_IDENTITY,
        },
      ],
    );
    expect(err.code).toBe(ErrorCode.AMBIGUOUS_IDENTITY);
    expect(JSON.stringify(err.getResponse())).toContain('"persisted":false');
  });

  it('refusalFromAuditFacts restores code and corrections', () => {
    const corr = [
      {
        index: 1,
        field: 'f',
        reason: 'r',
        code: ErrorCode.IDENTITY_MAPPING_REQUIRED,
      },
    ];
    const err = refusalFromAuditFacts({ intent_id: 'i', kind: 'k' } as any, {
      code: ErrorCode.IDENTITY_MAPPING_REQUIRED,
      corrections: JSON.stringify(corr),
    });
    expect(err.code).toBe(ErrorCode.IDENTITY_MAPPING_REQUIRED);
    expect(JSON.stringify(err.getResponse())).toContain('"index":1');
  });

  it('refusalFromAuditFacts falls back on an unknown code and bad or non-array corrections', () => {
    const dto: any = { intent_id: 'i', kind: 'k' };
    for (const corrections of ['{not json', '{"a":1}', undefined]) {
      const err = refusalFromAuditFacts(dto, { code: 'NOPE', corrections });
      expect(err.code).toBe(ErrorCode.INTEGRATION_CANDIDATE_NOT_ADMITTED);
      expect(JSON.stringify(err.getResponse())).toContain('"corrections":[]');
    }
  });
});
