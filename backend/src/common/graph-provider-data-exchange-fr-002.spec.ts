import { ErrorCode } from './errors/error-codes';
import {
  ExchangeSchemaVersionFact,
  IdentifierMappingFact,
  checkMappingEffective,
  checkSchemaCurrency,
  evaluateBatchMappings,
  partitionByVersion,
} from './graph-provider-data-exchange-policy-helper';

const schema = (
  o: Partial<ExchangeSchemaVersionFact> = {},
): ExchangeSchemaVersionFact => ({
  connection: 'moe',
  version: '2025-A',
  effectiveFrom: '2025-01-01',
  effectiveTo: '2025-12-31',
  status: 'active',
  ...o,
});
const map = (
  o: Partial<IdentifierMappingFact> = {},
): IdentifierMappingFact => ({
  internalId: 's1',
  externalId: 'E1',
  connection: 'moe',
  effectiveFrom: '2026-01-01',
  effectiveTo: '2026-04-30',
  provenance: 'registry',
  ...o,
});
const req = { connection: 'moe', version: '2025-A' };

describe('BP-BLUEPRINT-0457-001 FR-002 schema currency and mapping effectivity', () => {
  it('allows a schema effective on the submission day', () => {
    expect(checkSchemaCurrency(schema(), req, '2025-06-01').allowed).toBe(true);
  });

  it('refuses an expired schema with a typed correction', () => {
    const v = checkSchemaCurrency(schema(), req, '2026-01-02');
    expect(v).toMatchObject({
      allowed: false,
      code: ErrorCode.SCHEMA_VERSION_EXPIRED,
      correction: {
        field: 'schema_version',
        reason: 'expired',
        schemaVersion: '2025-A',
      },
    });
  });

  it('refuses a not-yet-effective, withdrawn, unknown or mismatched schema', () => {
    expect(checkSchemaCurrency(schema(), req, '2024-12-31')).toMatchObject({
      allowed: false,
    });
    expect(
      checkSchemaCurrency(schema({ status: 'withdrawn' }), req, '2025-06-01')
        .allowed,
    ).toBe(false);
    expect(checkSchemaCurrency(null, req, '2025-06-01').allowed).toBe(false);
    expect(
      checkSchemaCurrency(schema({ connection: 'x' }), req, '2025-06-01')
        .allowed,
    ).toBe(false);
  });

  it('treats the last effective day as still valid', () => {
    expect(checkSchemaCurrency(schema(), req, '2025-12-31').allowed).toBe(true);
  });

  it('partitions a mixed-version batch without coercing', () => {
    const parts = partitionByVersion([
      { schemaVersion: 'A', id: 1 },
      { schemaVersion: 'B', id: 2 },
      { schemaVersion: 'A', id: 3 },
    ]);
    expect([...parts.keys()]).toEqual(['A', 'B']);
    expect(parts.get('A')).toHaveLength(2);
  });

  it('uses the mapping effective on the record date', () => {
    const ms = [
      map(),
      map({ externalId: 'E2', effectiveFrom: '2026-05-01', effectiveTo: null }),
    ];
    const a = checkMappingEffective(ms, {
      connection: 'moe',
      internalId: 's1',
      recordDate: '2026-02-01',
    });
    const b = checkMappingEffective(ms, {
      connection: 'moe',
      internalId: 's1',
      recordDate: '2026-06-01',
    });
    expect(a).toMatchObject({ allowed: true, value: { externalId: 'E1' } });
    expect(b).toMatchObject({ allowed: true, value: { externalId: 'E2' } });
  });

  it('refuses a record date outside every mapping period', () => {
    const v = checkMappingEffective([map()], {
      connection: 'moe',
      internalId: 's1',
      recordDate: '2026-05-02',
    });
    expect(v).toMatchObject({
      allowed: false,
      code: ErrorCode.IDENTIFIER_MAPPING_NOT_EFFECTIVE,
    });
  });

  it('refuses overlapping mappings as ambiguous', () => {
    const v = checkMappingEffective([map(), map({ externalId: 'E9' })], {
      connection: 'moe',
      internalId: 's1',
      recordDate: '2026-02-01',
    });
    expect(v).toMatchObject({
      allowed: false,
      code: ErrorCode.AMBIGUOUS_IDENTITY,
    });
  });

  it('reports the remainder as partial when some records are out of period', () => {
    const r = evaluateBatchMappings(
      [
        map(),
        map({
          internalId: 's2',
          externalId: 'E2',
          effectiveFrom: '2026-03-01',
        }),
      ],
      [
        { internalId: 's1', recordDate: '2026-02-01' },
        { internalId: 's2', recordDate: '2026-02-01' },
      ],
      'moe',
    );
    expect(r.accepted).toEqual([{ internalId: 's1', externalId: 'E1' }]);
    expect(r.refused).toEqual([
      { internalId: 's2', code: ErrorCode.IDENTIFIER_MAPPING_NOT_EFFECTIVE },
    ]);
    expect(r.isPartial).toBe(true);
  });
});
