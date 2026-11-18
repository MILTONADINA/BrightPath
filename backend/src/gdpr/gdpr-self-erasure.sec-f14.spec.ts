import { ForbiddenException } from '@nestjs/common';
import { GdprService } from './gdpr.service';
import { GdprErasureService } from './gdpr-erasure.service';

/**
 * SEC-F14: POST /gdpr/me/data-erasure let any authenticated student
 * immediately and irreversibly hard-delete their attendance register,
 * soft-delete grades, withdraw enrolments and destroy clinical rows. Feature 83
 * FR-012/FR-013 + US-83.11: erasure is a reviewed rights case that preserves
 * statutory academic history. The subject path must now record a case and
 * destroy nothing.
 */
const DESTRUCTIVE = new Set([
  'delete',
  'deleteMany',
  'update',
  'updateMany',
  'upsert',
  '$executeRaw',
  '$executeRawUnsafe',
]);

function recordingPrisma(studentRows: Array<{ organization_id: string }>) {
  const destructive: string[] = [];
  const models: Record<string, any> = {
    students: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          studentRows.map((row, i) => ({ id: `stu-${i}`, ...row })),
        ),
    },
    rights_cases: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'case-1' }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    user_roles: { findFirst: jest.fn().mockResolvedValue({ id: 'r1' }) },
    profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'u1' }) },
  };
  const prisma: any = new Proxy(models, {
    get(target, model: string) {
      if (model === '$transaction') {
        return (work: (tx: unknown) => unknown) => work(prisma);
      }
      if (model === 'then') return undefined;
      if (!(model in target)) {
        target[model] = new Proxy(
          {},
          {
            get(_t, method: string) {
              return jest.fn(async () => {
                if (DESTRUCTIVE.has(method)) {
                  destructive.push(`${model}.${method}`);
                }
                return method.endsWith('Many') ? { count: 1 } : null;
              });
            },
          },
        );
      }
      const delegate = target[model];
      return new Proxy(delegate, {
        get(d, method: string) {
          if (DESTRUCTIVE.has(method)) {
            return jest.fn(async () => {
              destructive.push(`${model}.${method}`);
              return { count: 1 };
            });
          }
          return d[method];
        },
      });
    },
  });
  return { prisma, destructive, models };
}

function gdprService(prisma: any) {
  const erasure = new GdprErasureService(prisma);
  return {
    service: new GdprService({} as never, {} as never, erasure, prisma),
    erasure,
  };
}

describe('SEC-F14 a learner cannot self-execute erasure of statutory records', () => {
  it('SEC-F14 a student self-erasure opens a rights case and destroys nothing', async () => {
    const { prisma, destructive, models } = recordingPrisma([
      { organization_id: 'school-a' },
    ]);
    const { service } = gdprService(prisma);

    const result = await service.requestSelfDataErasure(
      'student-user',
      'erase my truancy',
      'tenant-1',
    );

    expect(result).toEqual(
      expect.objectContaining({ status: 'pending_review', caseRef: 'case-1' }),
    );
    expect(destructive).toEqual([]);
    expect(models.rights_cases.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'school-a',
          case_type: 'ERASURE',
          requester_authority: 'UNVERIFIED',
          recorded_by: 'student-user',
        }),
      }),
    );
  });

  it('SEC-F14 a repeated request re-joins the open case instead of erasing', async () => {
    const { prisma, destructive, models } = recordingPrisma([
      { organization_id: 'school-a' },
    ]);
    models.rights_cases.findFirst.mockResolvedValue({ id: 'case-open' });
    const { service } = gdprService(prisma);

    const result = await service.requestSelfDataErasure(
      'student-user',
      null,
      'tenant-1',
    );

    expect(result).toEqual(expect.objectContaining({ caseRef: 'case-open' }));
    expect(models.rights_cases.create).not.toHaveBeenCalled();
    expect(destructive).toEqual([]);
  });

  it('SEC-F14 the subject-initiated cascade refuses a learner even if routing is bypassed', async () => {
    const { prisma, destructive } = recordingPrisma([
      { organization_id: 'school-a' },
    ]);
    const { erasure } = gdprService(prisma);

    await expect(
      erasure.requestDataErasure(
        'student-user',
        null,
        'tenant-1',
        undefined,
        true,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(destructive).not.toContain('attendance_entries.deleteMany');
    expect(destructive).not.toContain('grades.updateMany');
  });

  it('SEC-F14 a non-learner subject keeps the transactional self-erasure', async () => {
    const { prisma } = recordingPrisma([]);
    const { service, erasure } = gdprService(prisma);
    const cascade = jest
      .spyOn(erasure, 'requestDataErasure')
      .mockResolvedValue({ success: true } as never);

    await service.requestSelfDataErasure('staff-user', null, 'tenant-1');

    expect(cascade).toHaveBeenCalledWith(
      'staff-user',
      null,
      'tenant-1',
      undefined,
      true,
    );
  });
});
