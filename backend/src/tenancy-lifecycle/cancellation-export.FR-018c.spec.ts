/**
 * J136 (feature 36 FR-018c AC2): a scheduled or effective cancellation does not
 * close the school's data export handlers, and opens nothing else. The real
 * boundary and subscription guards over in-memory facts.
 */
import { HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { AlumniDirectoryMentorshipController } from '../alumni/alumni-directory-mentorship.controller';
import { SecurityAuditController } from '../audit/security-audit.controller';
import { BackupController } from '../backup/backup.controller';
import { CacheService } from '../cache/cache.service';
import { SCHOOL_DATA_EXPORT_KEY } from '../common/decorators/school-data-export.decorator';
import { ErrorCode } from '../common/errors/error-codes';
import { SubscriptionGuard } from '../common/guards/subscription.guard';
import { GdprController } from '../gdpr/gdpr.controller';
import { PrismaService } from '../prisma/prisma.service';
import { LifecycleBoundaryGuard } from './lifecycle-boundary.guard';

const TENANT = '00000000-0000-4000-8000-000000000001';
const past = new Date(Date.now() - 86_400_000);

const exportHandler = GdprController.prototype.requestDataExport;
const otherHandler = () => undefined;

interface World {
  cancelled?: boolean;
  restricted?: boolean;
  status?: string;
}

async function guards(w: World, handler: (...args: never[]) => unknown) {
  const { cancelled = true, restricted, status = 'active' } = w;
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
  };
  const module = await Test.createTestingModule({
    providers: [
      Reflector,
      LifecycleBoundaryGuard,
      SubscriptionGuard,
      { provide: PrismaService, useValue: prisma },
      { provide: CacheService, useValue: { isAvailable: () => false } },
    ],
  }).compile();
  const context = new ExecutionContextHost(
    [
      {
        user: { sub: 'u1', tenant_id: TENANT, tenant_lifecycle: 'active' },
        headers: {},
      },
      {},
    ],
    GdprController,
    handler,
  );
  return {
    audits,
    boundary: () => module.get(LifecycleBoundaryGuard).canActivate(context),
    subscription: () => module.get(SubscriptionGuard).canActivate(context),
  };
}

describe('J136 export after cancellation', () => {
  it('admits an export handler past the boundary and audits the use', async () => {
    const { boundary, audits } = await guards({}, exportHandler);
    await expect(boundary()).resolves.toBe(true);
    expect(audits).toEqual(['LIFECYCLE_RETAINED_PATH_USED']);
  });

  it('refuses every other handler', async () => {
    const { boundary } = await guards({}, otherHandler);
    await expect(boundary()).rejects.toMatchObject({
      code: ErrorCode.TENANT_SERVICE_CANCELLED,
    });
  });

  it('keeps a restriction closed to an export handler', async () => {
    const { boundary } = await guards({ restricted: true }, exportHandler);
    await expect(boundary()).rejects.toMatchObject({
      code: expect.not.stringMatching(ErrorCode.TENANT_SERVICE_CANCELLED),
    });
  });

  it.each(['expired', 'cancelled', 'suspended'])(
    'asks no payment for the export of a cancelling school (%s)',
    async (status) => {
      const { subscription } = await guards({ status }, exportHandler);
      await expect(subscription()).resolves.toBe(true);
    },
  );

  it('still asks payment for another route, and without a cancellation', async () => {
    const other = await guards({ status: 'expired' }, otherHandler);
    await expect(other.subscription()).rejects.toBeInstanceOf(HttpException);
    const never = await guards(
      { status: 'expired', cancelled: false },
      exportHandler,
    );
    await expect(never.subscription()).rejects.toBeInstanceOf(HttpException);
  });

  it('marks the export handlers of the other modules', () => {
    for (const handler of [
      GdprController.prototype.requestDataExport,
      BackupController.prototype.exportData,
      SecurityAuditController.prototype.create,
      AlumniDirectoryMentorshipController.prototype.export,
    ])
      expect(Reflect.getMetadata(SCHOOL_DATA_EXPORT_KEY, handler)).toBe(true);
  });
});
