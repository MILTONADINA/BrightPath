import { NotFoundException } from '@nestjs/common';
import { GdprDataService } from './gdpr-data.service';
import { GdprErasureService } from './gdpr-erasure.service';
import { assertGdprSubjectOrganizationAuthority } from './gdpr-subject-organization.guard';

const SCHOOL_A = {
  actorUserId: 'principal-a',
  organizationScope: {
    tenantWide: false,
    organizationIds: ['school-a'],
  },
} as const;

function subjectReader(organizationId: string | null = 'school-a') {
  return {
    profiles: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'subject',
        organization_id: organizationId,
      }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ organization_id: organizationId }]),
    },
    students: { findMany: jest.fn().mockResolvedValue([]) },
    staff: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe('GDPR arbitrary-subject organization authority', () => {
  it('preserves same-school and tenant-wide authority', async () => {
    const reader = subjectReader('school-a');
    await expect(
      assertGdprSubjectOrganizationAuthority(
        reader as any,
        'subject',
        'tenant-1',
        SCHOOL_A,
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertGdprSubjectOrganizationAuthority(
        subjectReader('school-b') as any,
        'subject',
        'tenant-1',
        {
          actorUserId: 'tenant-admin',
          organizationScope: { tenantWide: true, organizationIds: [] },
        },
      ),
    ).resolves.toBeUndefined();
  });

  it('denies a school-A principal targeting a school-B or tenant-wide identity', async () => {
    await expect(
      assertGdprSubjectOrganizationAuthority(
        subjectReader('school-b') as any,
        'subject',
        'tenant-1',
        SCHOOL_A,
      ),
    ).rejects.toThrow(NotFoundException);
    await expect(
      assertGdprSubjectOrganizationAuthority(
        subjectReader(null) as any,
        'subject',
        'tenant-1',
        SCHOOL_A,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('fails closed when subject membership cannot be established', async () => {
    const reader = subjectReader();
    reader.profiles.findFirst.mockResolvedValue(null);
    reader.user_roles.findMany.mockResolvedValue([]);
    await expect(
      assertGdprSubjectOrganizationAuthority(
        reader as any,
        'missing',
        'tenant-1',
        SCHOOL_A,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('blocks cross-school export before any PII materialization', async () => {
    const prisma = {
      ...subjectReader('school-b'),
      security_audit_events: {
        create: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const service = new GdprDataService(prisma as any, {} as any);
    await expect(
      service.requestDataExport('subject', 'json', 'tenant-1', SCHOOL_A),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.security_audit_events.create).not.toHaveBeenCalled();
  });

  it('checks cross-school erasure inside the write transaction', async () => {
    const prisma: any = {
      ...subjectReader('school-b'),
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      user_roles: {
        ...subjectReader('school-b').user_roles,
        findFirst: jest.fn().mockResolvedValue({ id: 'role-1' }),
      },
      security_audit_events: {
        create: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
    const service = new GdprErasureService(prisma);
    await expect(
      service.requestDataErasure('subject', null, 'tenant-1', SCHOOL_A),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.security_audit_events.create).not.toHaveBeenCalled();
  });
});
