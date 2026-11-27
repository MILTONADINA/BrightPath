import {
  afterSecurityCursor,
  assertSameIntent,
  auditSecurityOperation,
  decodeSecurityCursor,
  encodeSecurityCursor,
  isUniqueViolation,
  principalInSchool,
  resolveSecurityActor,
  securityIntentDigest,
  securityPageLimit,
} from './security-operations.helper';
import { ErrorCode } from '../common/errors/error-codes';

const actor = { tenantId: 't1', schoolId: 'o1', userId: 'u1' };

describe('resolveSecurityActor', () => {
  const prisma = (profile: unknown) => ({
    profiles: { findFirst: jest.fn().mockResolvedValue(profile) },
  });

  it('derives tenant and school from the profile, never from the caller', async () => {
    const p = prisma({ tenant_id: 't1', organization_id: 'o1' });
    await expect(
      resolveSecurityActor(p as never, { sub: 'u1', tenant_id: 't1' } as never),
    ).resolves.toEqual(actor);
    expect(p.profiles.findFirst).toHaveBeenCalledWith({
      where: { id: 'u1' },
      select: { tenant_id: true, organization_id: true },
    });
  });

  it('requires a leaf school and refuses a token tenant that differs from the profile', async () => {
    await expect(
      resolveSecurityActor(prisma(null) as never, { sub: 'u1' } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.SECURITY_SCHOOL_SCOPE_REQUIRED,
    });
    await expect(
      resolveSecurityActor(
        prisma({ tenant_id: 't1', organization_id: null }) as never,
        { sub: 'u1' } as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SECURITY_SCHOOL_SCOPE_REQUIRED });
    await expect(
      resolveSecurityActor(
        prisma({ tenant_id: 't1', organization_id: 'o1' }) as never,
        { sub: 'u1', tenant_id: 'other' } as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SECURITY_SCHOOL_SCOPE_REQUIRED });
  });
});

describe('security operations helpers', () => {
  it('principalInSchool predicates tenant and school', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ id: 'p' })
      .mockResolvedValueOnce(null);
    await expect(
      principalInSchool({ profiles: { findFirst } } as never, actor, 'p'),
    ).resolves.toBe(true);
    await expect(
      principalInSchool({ profiles: { findFirst } } as never, actor, 'p'),
    ).resolves.toBe(false);
    expect(findFirst.mock.calls[0][0].where).toEqual({
      id: 'p',
      tenant_id: 't1',
      organization_id: 'o1',
    });
  });

  it('intent digests bind the actor, school and body; same-intent check allows first use', () => {
    const a = securityIntentDigest('op', actor as never, { x: 1 });
    expect(
      securityIntentDigest('op', { ...actor, userId: 'u2' } as never, { x: 1 }),
    ).not.toBe(a);
    expect(
      securityIntentDigest('op', { ...actor, schoolId: 'o2' } as never, {
        x: 1,
      }),
    ).not.toBe(a);
    expect(() => assertSameIntent(null, a)).not.toThrow();
    expect(() => assertSameIntent(a, a)).not.toThrow();
    expect(() => assertSameIntent('other', a)).toThrow();
  });

  it('detects unique violations only by P2002', () => {
    expect(isUniqueViolation({ code: 'P2002' })).toBe(true);
    expect(isUniqueViolation({ code: 'P2003' })).toBe(false);
    expect(isUniqueViolation(null)).toBe(false);
  });

  it('audits opaque ids with default changes and status', async () => {
    const create = jest.fn();
    await auditSecurityOperation(
      { audit_logs: { create } } as never,
      actor as never,
      { action: 'a', resourceType: 'FacilityWorkOrder', resourceId: 'r' },
    );
    expect(create).toHaveBeenCalledWith({
      data: {
        tenant_id: 't1',
        user_id: 'u1',
        action: 'a',
        resource_type: 'FacilityWorkOrder',
        resource_id: 'r',
        school_id: 'o1',
        changes: {},
        status: 'success',
      },
    });
    await auditSecurityOperation(
      { audit_logs: { create } } as never,
      { tenantId: 't1', schoolId: 'o1', userId: null },
      {
        action: 'b',
        resourceType: 'SecurityIncident',
        resourceId: 'r2',
        changes: { n: 1 },
        status: 'denied',
      },
    );
    expect(create.mock.calls[1][0].data).toMatchObject({
      user_id: null,
      changes: { n: 1 },
      status: 'denied',
    });
  });

  it('page limits default to 25 and cap at 100', () => {
    expect(securityPageLimit()).toBe(25);
    expect(securityPageLimit(0)).toBe(25);
    expect(securityPageLimit(1.5)).toBe(25);
    expect(securityPageLimit(40)).toBe(40);
    expect(securityPageLimit(500)).toBe(100);
  });

  it('cursors round-trip, absent means first page, and malformed cursors are refused', () => {
    const row = { created_at: new Date('2026-11-18T10:00:00.000Z'), id: 'r1' };
    expect(decodeSecurityCursor(encodeSecurityCursor(row))).toEqual({
      createdAt: row.created_at,
      id: 'r1',
    });
    expect(decodeSecurityCursor(undefined)).toBeNull();
    const enc = (v: unknown) =>
      Buffer.from(JSON.stringify(v)).toString('base64url');
    for (const bad of [
      '!!!',
      enc({ a: 1 }),
      enc([1, 'x']),
      enc(['not-a-date', 'x']),
      'e30',
    ]) {
      expect(() => decodeSecurityCursor(bad)).toThrow(
        expect.objectContaining({ code: ErrorCode.VALIDATION_FIELD_INVALID }),
      );
    }
  });

  it('keyset filter is empty without a cursor and strictly-after with one', () => {
    expect(afterSecurityCursor(null)).toEqual({});
    const createdAt = new Date('2026-01-01');
    expect(afterSecurityCursor({ createdAt, id: 'r1' })).toEqual({
      OR: [
        { created_at: { lt: createdAt } },
        { created_at: createdAt, id: { lt: 'r1' } },
      ],
    });
  });
});
