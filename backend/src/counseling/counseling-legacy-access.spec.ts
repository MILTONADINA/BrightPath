import { grantWorld } from '../auth/role-grants/named-grant-route.spec-helper';
import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
  Type,
} from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  COUNSELING_CAPABILITY_KEY,
  CounselingCapabilityGuard,
} from './counseling-capability.guard';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingActionsController } from './counseling-actions.controller';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import { CounselingQueriesController } from './counseling-queries.controller';
import { CounselingController } from './counseling.controller';
import { WelfareRecordsController } from './welfare-records.controller';

const LEGACY: Type<object>[] = [
  CounselingController,
  CounselingQueriesController,
  CounselingActionsController,
  WelfareRecordsController,
];

function handlers(controller: Type<object>): [string, () => unknown][] {
  return Object.getOwnPropertyNames(controller.prototype)
    .map((name): [string, () => unknown] => [
      name,
      Reflect.get(controller.prototype, name) as () => unknown,
    ])
    .filter(
      ([name, fn]) =>
        name !== 'constructor' &&
        typeof fn === 'function' &&
        Reflect.getMetadata(METHOD_METADATA, fn) !== undefined,
    );
}

function contextFor(
  controller: Type<object>,
  handler: () => unknown,
  user: Record<string, unknown>,
): { context: ExecutionContext; req: Record<string, unknown> } {
  const req: Record<string, unknown> = { user };
  const context = {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  return { context, req };
}

const USER = { tenant_id: 'tenant-1', sub: 'user-1' };

describe('FR-007: legacy counseling routes need a capability, not a role', () => {
  it('declares one capability on every legacy handler and no role list', () => {
    let count = 0;
    for (const controller of LEGACY) {
      for (const [name, fn] of handlers(controller)) {
        count += 1;
        expect({
          handler: `${controller.name}.${name}`,
          capability: Reflect.getMetadata(COUNSELING_CAPABILITY_KEY, fn),
          roles: Reflect.getMetadata(ROLES_KEY, fn),
        }).toEqual({
          handler: `${controller.name}.${name}`,
          capability: expect.stringMatching(/^counseling\.[a-z]+\.[a-z]+$/),
          roles: undefined,
        });
      }
    }
    expect(count).toBe(13);
  });

  it('refuses every legacy handler to a person with no named grant', async () => {
    const guard = new CounselingCapabilityGuard(
      new Reflector(),
      new CounselingCapabilityService(grantWorld().db as PrismaService),
    );
    expect(Array.from(LEGACY).length).toBeGreaterThan(0);
    for (const controller of LEGACY) {
      for (const [, fn] of handlers(controller)) {
        const { context } = contextFor(controller, fn, USER);
        await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
      }
    }
  });

  it('scopes a granted route to exactly the schools holding the capability', async () => {
    const organizationsWith = jest.fn().mockResolvedValue(['school-a']);
    const guard = new CounselingCapabilityGuard(new Reflector(), {
      organizationsWith,
    } as unknown as CounselingCapabilityService);
    const handler = handlers(CounselingController)[0][1];
    const { context, req } = contextFor(CounselingController, handler, USER);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(organizationsWith).toHaveBeenCalledWith(
      'tenant-1',
      'user-1',
      Reflect.getMetadata(COUNSELING_CAPABILITY_KEY, handler),
    );
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: ['school-a'],
    });
  });

  it('refuses a handler that declares no capability, without reading grants', async () => {
    const organizationsWith = jest.fn();
    const guard = new CounselingCapabilityGuard(new Reflector(), {
      organizationsWith,
    } as unknown as CounselingCapabilityService);
    class Bare {
      handle(): void {}
    }
    const { context } = contextFor(Bare, Bare.prototype.handle, USER);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(organizationsWith).not.toHaveBeenCalled();
  });

  it('refuses a request with no verified tenant before reading grants', async () => {
    const organizationsWith = jest.fn();
    const guard = new CounselingCapabilityGuard(new Reflector(), {
      organizationsWith,
    } as unknown as CounselingCapabilityService);
    const handler = handlers(CounselingController)[0][1];
    const { context } = contextFor(CounselingController, handler, {
      sub: 'user-1',
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(organizationsWith).not.toHaveBeenCalled();
  });
});

describe('FR-007: the assignment predicate of the legacy session and welfare routes', () => {
  const SCOPE = { tenantWide: false, organizationIds: ['school-a'] };
  let prisma: {
    staff: { findFirst: jest.Mock };
    counseling_sessions: { findFirst: jest.Mock };
    welfare_records: { findFirst: jest.Mock };
    students: { findFirst: jest.Mock };
  };
  let audit: { log: jest.Mock };
  let access: CounselingLegacyAccessService;

  beforeEach(() => {
    prisma = {
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
      counseling_sessions: { findFirst: jest.fn() },
      welfare_records: { findFirst: jest.fn() },
      students: { findFirst: jest.fn() },
    };
    audit = { log: jest.fn() };
    access = new CounselingLegacyAccessService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
    );
  });

  it('resolves the caller to their own tenant-scoped staff id', async () => {
    await expect(access.ownCounselor('tenant-1', 'user-1')).resolves.toBe(
      'staff-1',
    );
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', user_id: 'user-1', deleted_at: null },
      select: { id: true },
    });
  });

  it('refuses a counselor id that names another staff member', async () => {
    await expect(
      access.ownCounselor('tenant-1', 'user-1', 'staff-2'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a caller with no staff row', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);
    await expect(
      access.ownCounselor('tenant-1', 'user-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('opens a session only to its assigned counselor, tenant and school scoped', async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValue({ id: 'session-1' });
    await expect(
      access.requireOwnSession('tenant-1', SCOPE, 'user-1', 'session-1'),
    ).resolves.toBeUndefined();
    expect(prisma.counseling_sessions.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        students: {
          tenant_id: 'tenant-1',
          organization_id: { in: ['school-a'] },
        },
        id: 'session-1',
        counselor_id: 'staff-1',
      },
      select: { id: true },
    });
  });

  it("hides another counselor's session behind the same 404 as an absent one", async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValue(null);
    await expect(
      access.requireOwnSession('tenant-1', SCOPE, 'user-1', 'session-9'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers 404 for a session when the caller has no staff row, reading no session', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);
    await expect(
      access.requireOwnSession('tenant-1', SCOPE, 'user-1', 'session-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.counseling_sessions.findFirst).not.toHaveBeenCalled();
  });

  it('answers a welfare record outside the school scope as a missing record, never naming the learner', async () => {
    prisma.welfare_records.findFirst.mockResolvedValue({
      student_id: 'learner-secret',
    });
    prisma.students.findFirst.mockResolvedValue(null);
    const outcome = await access
      .requireWelfareInScope('tenant-1', SCOPE, 'user-1', 'welfare-1')
      .catch((e: unknown) => e);
    expect(outcome).toBeInstanceOf(NotFoundException);
    expect((outcome as NotFoundException).message).toBe(
      'Welfare record welfare-1 not found',
    );
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'learner-secret',
        tenant_id: 'tenant-1',
        organization_id: { in: ['school-a'] },
      }),
      select: { id: true },
    });
  });

  it('admits a welfare record whose learner is in the school scope', async () => {
    prisma.welfare_records.findFirst.mockResolvedValue({ student_id: 'l-1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'l-1' });
    await expect(
      access.requireWelfareInScope('tenant-1', SCOPE, 'user-1', 'welfare-1'),
    ).resolves.toBeUndefined();
  });

  it('answers an absent welfare record with 404', async () => {
    prisma.welfare_records.findFirst.mockResolvedValue(null);
    await expect(
      access.requireWelfareInScope('tenant-1', SCOPE, 'user-1', 'welfare-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('FR-008: a refused session audits the scope class only, naming no id and no content', async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValue(null);
    await access
      .requireOwnSession('tenant-1', SCOPE, 'user-1', 'session-9')
      .catch(() => undefined);
    expect(audit.log).toHaveBeenCalledTimes(1);
    expect(audit.log).toHaveBeenCalledWith({
      tenantId: 'tenant-1',
      userId: 'user-1',
      action: 'READ',
      resourceType: 'CounselingSession',
      changes: {
        scope: 'session_denied',
        category: 'session',
        purpose: 'session.counselor_assignment',
      },
    });
  });

  it('FR-008: a refused welfare record audits the scope class only, for a missing record and an out-of-school learner alike', async () => {
    prisma.welfare_records.findFirst.mockResolvedValue(null);
    await access
      .requireWelfareInScope('tenant-1', SCOPE, 'user-1', 'welfare-1')
      .catch(() => undefined);
    prisma.welfare_records.findFirst.mockResolvedValue({ student_id: 'l-1' });
    prisma.students.findFirst.mockResolvedValue(null);
    await access
      .requireWelfareInScope('tenant-1', SCOPE, 'user-1', 'welfare-1')
      .catch(() => undefined);
    expect(audit.log.mock.calls).toEqual([
      [
        expect.objectContaining({
          changes: {
            scope: 'welfare_denied',
            category: 'welfare',
            purpose: 'welfare.school_scope',
          },
        }),
      ],
      [
        expect.objectContaining({
          changes: {
            scope: 'welfare_denied',
            category: 'welfare',
            purpose: 'welfare.school_scope',
          },
        }),
      ],
    ]);
    expect(JSON.stringify(audit.log.mock.calls)).not.toContain('l-1');
  });

  it('FR-008: an admitted session or welfare record writes no denial fact', async () => {
    prisma.counseling_sessions.findFirst.mockResolvedValue({ id: 'session-1' });
    await access.requireOwnSession('tenant-1', SCOPE, 'user-1', 'session-1');
    prisma.welfare_records.findFirst.mockResolvedValue({ student_id: 'l-1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'l-1' });
    await access.requireWelfareInScope(
      'tenant-1',
      SCOPE,
      'user-1',
      'welfare-1',
    );
    expect(audit.log).not.toHaveBeenCalled();
  });
});
