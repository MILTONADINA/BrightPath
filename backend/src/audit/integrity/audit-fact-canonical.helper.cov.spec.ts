import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors';
import {
  assertAuditFactIsMetadataOnly,
  canonicalAuditValue,
} from './audit-fact-canonical.helper';
import type { AuditFactInput } from './audit-fact.types';

const input = (over: Record<string, unknown> = {}): AuditFactInput =>
  ({
    tenantId: 't1',
    organizationId: null,
    factClass: 'AUTHORITATIVE',
    catalogueOperationId: 'access.grant.issue',
    principalType: 'USER',
    principalId: 'p1',
    decision: 'ALLOW',
    reasonCategory: 'granted',
    ...over,
  }) as unknown as AuditFactInput;

const rejection = (over: Record<string, unknown>) => {
  try {
    assertAuditFactIsMetadataOnly(input(over));
  } catch (e) {
    return e as {
      code?: string;
      message: string;
      details?: unknown;
      response?: unknown;
    };
  }
  return null;
};

describe('canonicalAuditValue', () => {
  it('renders values losslessly and nulls null/undefined', () => {
    expect(canonicalAuditValue(null)).toBeNull();
    expect(canonicalAuditValue(undefined)).toBeNull();
    expect(canonicalAuditValue(BigInt('9007199254740993'))).toBe(
      '9007199254740993',
    );
    expect(canonicalAuditValue(new Date('2026-01-02T03:04:05.678Z'))).toBe(
      '2026-01-02T03:04:05.678Z',
    );
    expect(canonicalAuditValue(new Prisma.Decimal('0.1000'))).toBe('0.1');
    expect(canonicalAuditValue(42)).toBe('42');
    expect(canonicalAuditValue('text')).toBe('text');
    expect(canonicalAuditValue(true)).toBe('true');
  });

  it('refuses numbers that are not safe integers', () => {
    for (const n of [0.1, 2 ** 53, Number.NaN]) {
      expect(() => canonicalAuditValue(n)).toThrow('safe integers');
    }
  });
});

describe('assertAuditFactIsMetadataOnly', () => {
  it('accepts a metadata-only fact, including a 64-hex intent id', () => {
    expect(() =>
      assertAuditFactIsMetadataOnly(input({ intentId: 'a'.repeat(64) })),
    ).not.toThrow();
  });

  it('refuses credential shapes, long opaque blobs and over-long fields without echoing them', () => {
    const jwt = 'eyJhbGciOiJI.eyJzdWIiOiIx';
    for (const [field, value] of [
      ['purpose', 'Bearer abc123'],
      ['target_ref', jwt],
      ['reason_category', 'password=hunter2'],
      ['principal_id', 'x'.repeat(60)],
      ['reason_category', 'r'.repeat(65)],
    ] as const) {
      const key =
        field === 'target_ref'
          ? 'targetRef'
          : field === 'principal_id'
            ? 'principalId'
            : field === 'reason_category'
              ? 'reasonCategory'
              : field;
      const err = rejection({ [key]: value });
      expect(err?.message).toBe('Audit fact field is not metadata-only');
      expect(JSON.stringify(err)).not.toContain(value);
    }
  });

  it('refuses a fact with no operation or no reason category', () => {
    expect(rejection({ catalogueOperationId: '' })?.message).toBe(
      'Audit fact requires an operation and a reason category',
    );
    expect(rejection({ reasonCategory: '' })?.message).toBe(
      'Audit fact requires an operation and a reason category',
    );
  });

  it('requires a correction to link the fact it corrects', () => {
    expect(rejection({ factClass: 'CORRECTION' })?.message).toBe(
      'A correction must link the fact it corrects',
    );
    expect(
      rejection({ factClass: 'CORRECTION', correctsId: 'orig-1' }),
    ).toBeNull();
  });
});

describe('error code', () => {
  it('uses the payload-rejected code', () => {
    expect(ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED).toBeDefined();
    expect(() => canonicalAuditValue(0.5)).toThrow(
      expect.objectContaining({ code: ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED }),
    );
  });
});
