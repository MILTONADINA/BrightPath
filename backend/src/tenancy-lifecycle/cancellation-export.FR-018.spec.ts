/**
 * J136 AC7 (feature 36 FR-018, INV-AUTHZ-558): after a cancellation takes
 * effect the school's data export handlers still run, without a retained-path
 * policy or grant; no other route does, and a restriction keeps its own rules.
 * The real boundary and subscription guards over in-memory facts.
 */
import { HttpException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { CacheService } from '../cache/cache.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { ExportStudentsController } from '../export/export-students.controller';
import type { PrismaService } from '../prisma/prisma.service';
import { LifecycleBoundaryGuard } from './lifecycle-boundary.guard';

const TENANT = '00000000-0000-4000-8000-000000000001';
const past = new Date(Date.now() - 86_400_000);

const exportHandler = ExportStudentsController.prototype
  .exportStudents as unknown as () => unknown;
const otherHandler = () => undefined;

interface World {
  cancelled?: boolean;
  restricted?: boolean;
  status?: string;
}

function world({ cancelled = true, restricted, status = 'active' }: World) {
  const audits: string[] = [];
  const prisma = {
    tenant_restrictions: {
      findMany: () =>
        Promise.resolve(
          restricted
            ? [
                {
                  id: 'r1',
                  state: 'in_force',
                  effective_at: past,
                  lift_effective_at: null,
                },
              ]
            : [],
        ),
    },
    entitlement_suspensions: { findMany: () => Promise.resolve([]) },
    tenant_cancellations: {
      findFirst: () =>
        Promise.resolve(cancelled ? { id: 'c1', effective_at: past } : null),
    },
    tenant_subscription: {
      findUnique: () => Promise.resolve({ status, current_period_end: past }),
    },
    audit_logs: {
      create: (args: { data: { action: string } }) => {
        audits.push(args.data.action);
        return Promise.resolve({});
      },
    },
  } as unknown as PrismaService;
  return { prisma, audits };
}

function context(handler: () => unknown): ExecutionContext {
  const request = {
    user: { sub: 'u1', tenant_id: TENANT, tenant_lifecycle: 'active' },
    headers: {},
  };
  return {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => ExportStudentsController,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

const boundary = (w: World, handler: () => unknown) => {
  const built = world(w);
  return {
    ...built,
    run: () =>
      new LifecycleBoundaryGuard(new Reflector(), built.prisma).canActivate(
        context(handler),
      ),
  };
};

const subscription = (w: World, handler: () => unknown) =>
  new SubscriptionGuard(new Reflector(), world(w).prisma, {
    isAvailable: () => false,
  } as unknown as CacheService).canActivate(context(handler));

describe('J136 AC7 export after cancellation', () => {
  it('admits the export handler and audits the use', async () => {
    const { run, audits } = boundary({}, exportHandler);
    await expect(run()).resolves.toBe(true);
    expect(audits).toEqual(['LIFECYCLE_RETAINED_PATH_USED']);
  });

  it('refuses every other handler', async () => {
    const { run } = boundary({}, otherHandler);
    await expect(run()).rejects.toMatchObject({
      code: ErrorCode.TENANT_SERVICE_CANCELLED,
    });
  });

  it('keeps a restriction closed to the export handler', async () => {
    const { run } = boundary({ restricted: true }, exportHandler);
    await expect(run()).rejects.toBeInstanceOf(DomainException);
  });

  it.each(['expired', 'cancelled'])(
    'asks no payment for the export of a cancelled school (%s)',
    async (status) => {
      await expect(subscription({ status }, exportHandler)).resolves.toBe(true);
    },
  );

  it('still asks payment for another route, and without a cancellation', async () => {
    await expect(
      subscription({ status: 'expired' }, otherHandler),
    ).rejects.toBeInstanceOf(HttpException);
    await expect(
      subscription({ status: 'expired', cancelled: false }, exportHandler),
    ).rejects.toBeInstanceOf(HttpException);
  });
});
