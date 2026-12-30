import { ConflictException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import {
  assertSameIntent,
  buildConsentDeps,
  grantWindow,
  resolveStaffCtx,
  resolveSubjectCtx,
  scopedWhere,
  subjectFromRequest,
  UNCONFIGURED_ALUMNI_CONSENT_PORTS,
} from './alumni-consent-context.helper';

const admitted = {
  id: 'alum-1',
  tenant_id: 'tenant-test-1',
  organization_id: 'org-test-1',
  identity_version: 2,
};

describe('alumni consent context', () => {
  it('scopes queries and compares intent fields including dates', () => {
    expect(
      scopedWhere({
        tenantId: 'tenant-test-1',
        organizationId: 'org-test-1',
        alumniId: 'alum-1',
        identityVersion: 2,
        actorUserId: 'actor-1',
        actorKind: 'STAFF',
      }),
    ).toEqual({
      tenant_id: 'tenant-test-1',
      organization_id: 'org-test-1',
      alumni_id: 'alum-1',
    });
    const when = new Date('2026-01-02T00:00:00.000Z');
    expect(
      assertSameIntent({ at: when, n: 1 }, { at: new Date(when), n: 1 }),
    ).toBe(true);
    expect(assertSameIntent(null, { n: 1 })).toBe(false);
    expect(() =>
      assertSameIntent(
        { at: when },
        { at: new Date('2026-02-02T00:00:00.000Z') },
      ),
    ).toThrow(ConflictException);
    expect(() => assertSameIntent({ n: 1 }, { n: 2 })).toThrow(
      ConflictException,
    );
  });

  it('builds deps, windows and the subject pair from the request', () => {
    const prisma = {} as never;
    const audit = {} as never;
    const built = buildConsentDeps(prisma, audit, { k: 1 }, undefined);
    expect(built.ports).toBe(UNCONFIGURED_ALUMNI_CONSENT_PORTS);
    expect(built.encryption).toEqual({ k: 1 });
    expect(built.now()).toBeInstanceOf(Date);
    expect(
      grantWindow({
        window_start: '2026-01-01T00:00:00.000Z',
        window_end: '2026-02-01T00:00:00.000Z',
      }).window_start.toISOString(),
    ).toBe('2026-01-01T00:00:00.000Z');
    expect(
      subjectFromRequest({
        user: { tenant_id: 'tenant-test-1', userId: 'user-1' },
      } as never),
    ).toEqual(['tenant-test-1', 'user-1']);
    expect(
      subjectFromRequest({
        user: { tenant_id: 'tenant-test-1', sub: 'sub-1' },
      } as never)[1],
    ).toBe('sub-1');
  });

  it('resolves a subject and a staff actor, and refuses an incomplete aggregate', async () => {
    const prisma = {
      alumni: { findFirst: jest.fn().mockResolvedValue(admitted) },
    };
    const ports = {
      resolveSubject: jest
        .fn()
        .mockResolvedValue({ alumniId: 'alum-1', adult: true }),
      awardFacts: jest.fn(),
    };
    const deps = { prisma, ports } as never;
    const subject = await resolveSubjectCtx(deps, 'tenant-test-1', 'user-1');
    expect(subject).toMatchObject({
      actorKind: 'SUBJECT',
      organizationId: 'org-test-1',
      alumniId: 'alum-1',
    });
    expect(ports.resolveSubject).toHaveBeenCalledWith(
      'tenant-test-1',
      'user-1',
    );
    await expect(
      resolveSubjectCtx(deps, 'tenant-test-1', null),
    ).rejects.toBeInstanceOf(NotFoundException);
    ports.resolveSubject.mockResolvedValueOnce({
      alumniId: 'alum-1',
      adult: false,
    });
    await expect(
      resolveSubjectCtx(deps, 'tenant-test-1', 'user-1'),
    ).rejects.toBeInstanceOf(NotFoundException);

    const staff = await resolveStaffCtx(
      { prisma } as never,
      'tenant-test-1',
      'alum-1',
      null,
      { tenantWide: true, organizationIds: [] },
    );
    expect(staff.actorKind).toBe('STAFF');
    const where = prisma.alumni.findFirst.mock.calls.at(-1)[0].where;
    expect(where.organization_id).toBeUndefined();

    await resolveStaffCtx(
      { prisma } as never,
      'tenant-test-1',
      'alum-1',
      'actor-1',
      { tenantWide: false, organizationIds: ['org-test-1'] },
    );
    expect(
      prisma.alumni.findFirst.mock.calls.at(-1)[0].where.organization_id,
    ).toEqual({ in: ['org-test-1'] });

    prisma.alumni.findFirst.mockResolvedValueOnce({
      ...admitted,
      organization_id: null,
    });
    await expect(
      resolveStaffCtx(
        { prisma } as never,
        'tenant-test-1',
        'alum-1',
        'actor-1',
        { tenantWide: true, organizationIds: [] },
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });
});
