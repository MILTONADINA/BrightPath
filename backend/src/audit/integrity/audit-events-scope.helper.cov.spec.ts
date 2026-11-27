import {
  resolveAuditEventsScope,
  encodeSequenceCursor,
  decodeSequenceCursor,
  buildAuditEventsWhere,
  toAuditFactDto,
} from './audit-events-scope.helper';
import { ErrorCode } from '../../common/errors';
import { holdsDurableProcessAuditCapability } from '../../common/capabilities/durable-process-audit.capabilities';

jest.mock(
  '../../common/capabilities/durable-process-audit.capabilities',
  () => ({
    ...jest.requireActual(
      '../../common/capabilities/durable-process-audit.capabilities',
    ),
    holdsDurableProcessAuditCapability: jest.fn(),
  }),
);
const holds = holdsDurableProcessAuditCapability as jest.Mock;
const T = 't-1';
const base = {
  principalId: 'p',
  tenantId: T,
  operator: false,
  roleRows: [],
  organizationIds: [] as string[],
};

describe('audit-events-scope helper (coverage)', () => {
  beforeEach(() => holds.mockReset().mockReturnValue(true));

  describe('operator', () => {
    it('denies without capability', () => {
      holds.mockReturnValue(false);
      expect(() =>
        resolveAuditEventsScope(
          { ...base, operator: true },
          { tenant_id: 'x' },
        ),
      ).toThrow('Operator audit search is not granted');
    });
    it('requires tenant_id', () => {
      try {
        resolveAuditEventsScope({ ...base, operator: true }, {});
        fail('should throw');
      } catch (e) {
        expect((e as { code: string }).code).toBe(
          ErrorCode.AUDIT_SEARCH_SCOPE_REQUIRED,
        );
      }
    });
    it('uses the requested tenant and optional school', () => {
      expect(
        resolveAuditEventsScope(
          { ...base, operator: true },
          { tenant_id: 'x', organization_id: 'o' },
        ),
      ).toEqual({
        tenantId: 'x',
        organizationId: 'o',
        operator: true,
      });
      expect(
        resolveAuditEventsScope({ ...base, operator: true }, { tenant_id: 'x' })
          .organizationId,
      ).toBeNull();
    });
  });

  describe('school administrator', () => {
    it('requires a JWT tenant', () => {
      expect(() =>
        resolveAuditEventsScope({ ...base, tenantId: null }, {}),
      ).toThrow('Tenant context is required');
    });
    it('denies a school not held', () => {
      expect(() =>
        resolveAuditEventsScope(
          { ...base, organizationIds: ['a'] },
          { organization_id: 'b' },
        ),
      ).toThrow('Your role is not scoped to that school');
    });
    it('uses the explicit held school and checks capability against it', () => {
      const s = resolveAuditEventsScope(
        { ...base, organizationIds: ['a', 'b'] },
        { organization_id: 'b' },
      );
      expect(s).toEqual({ tenantId: T, organizationId: 'b', operator: false });
      expect(holds).toHaveBeenCalledWith('audit.events.search.school', [], 'b');
    });
    it('defaults to the single held school', () => {
      expect(
        resolveAuditEventsScope({ ...base, organizationIds: ['a'] }, {})
          .organizationId,
      ).toBe('a');
    });
    it('denies when no school is held', () => {
      expect(() => resolveAuditEventsScope(base, {})).toThrow(
        'No school-scoped role',
      );
    });
    it('requires organization_id when several held', () => {
      expect(() =>
        resolveAuditEventsScope({ ...base, organizationIds: ['a', 'b'] }, {}),
      ).toThrow('organization_id is required');
    });
    it('denies when capability is not granted', () => {
      holds.mockReturnValue(false);
      expect(() =>
        resolveAuditEventsScope({ ...base, organizationIds: ['a'] }, {}),
      ).toThrow('School audit search is not granted');
    });
  });

  describe('cursor', () => {
    it('round trips and treats empty as null', () => {
      expect(decodeSequenceCursor(encodeSequenceCursor(BigInt(42)))).toBe(
        BigInt(42),
      );
      expect(decodeSequenceCursor(undefined)).toBeNull();
      expect(decodeSequenceCursor('')).toBeNull();
    });
    it('rejects malformed cursors', () => {
      const bad = Buffer.from('s:0').toString('base64url');
      expect(() => decodeSequenceCursor(bad)).toThrow(
        'Invalid pagination cursor',
      );
      expect(() => decodeSequenceCursor('!!!')).toThrow(
        'Invalid pagination cursor',
      );
    });
  });

  describe('buildAuditEventsWhere', () => {
    it('always scopes by tenant only', () => {
      expect(
        buildAuditEventsWhere(
          { tenantId: T, organizationId: null, operator: true },
          {},
        ),
      ).toEqual({
        tenant_id: T,
      });
    });
    it('adds school, filters, range and cursor', () => {
      const where = buildAuditEventsWhere(
        { tenantId: T, organizationId: 'o', operator: false },
        {
          catalogue_operation_id: 'op',
          principal_id: 'pr',
          from: '2026-01-01T00:00:00Z',
          to: '2026-02-01T00:00:00Z',
          cursor: encodeSequenceCursor(BigInt(9)),
        },
      );
      expect(where).toEqual({
        tenant_id: T,
        organization_id: 'o',
        catalogue_operation_id: 'op',
        principal_id: 'pr',
        occurred_at: {
          gte: new Date('2026-01-01T00:00:00Z'),
          lt: new Date('2026-02-01T00:00:00Z'),
        },
        sequence: { lt: BigInt(9) },
      });
    });
    it('supports one-sided range', () => {
      const w = buildAuditEventsWhere(
        { tenantId: T, organizationId: null, operator: true },
        { from: '2026-01-01T00:00:00Z' },
      );
      expect(w.occurred_at).toEqual({ gte: new Date('2026-01-01T00:00:00Z') });
    });
  });

  it('toAuditFactDto stringifies sequence and date', () => {
    const dto = toAuditFactDto({
      sequence: BigInt(5),
      occurred_at: new Date('2026-01-01T00:00:00Z'),
      tenant_id: T,
    } as never);
    expect(dto).toMatchObject({
      sequence: '5',
      occurred_at: '2026-01-01T00:00:00.000Z',
      tenant_id: T,
    });
  });
});
