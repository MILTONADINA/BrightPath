/**
 * Feature 36 FR-020 (BP-TENANT-DELETE-001, LB-06-F12): in FIRST_SCHOOL_PORTAL_V1
 * deletion is not enabled; the fallback is retain-and-restrict. Execution
 * answers RELEASE.OPERATION.DISABLED before any read, and the legacy
 * "decommission" DELETE route no longer writes tenant status: it points to the
 * catalogued restriction and deletion-plan operations instead.
 * Written per owner order 2026-11-10; not run until the platform is coded.
 */
import { HttpStatus } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { DeletionPlanService } from './deletion-plan.service';
import {
  DeletionExecutionNotAdmitted,
  NoCounselRetentionPolicy,
  UnconfiguredDeletionStoreExecutor,
  UnknownLegalHolds,
  type DeletionStoreEffect,
  type DeletionStoreResult,
} from './deletion-plan.ports';
import { serialPrisma } from './testing/claims-db.fixture';
import { PlatformTenantsController } from '../platform-tenants.controller';
import { LEGACY_REPLACEMENTS } from '../platform-legacy-bypass.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const PLAN = '55555555-5555-4555-8555-555555555555';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const T0 = new Date('2026-11-12T08:00:00Z');

async function rejection(promise: Promise<unknown>): Promise<DomainException> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a DomainException');
}

class RecordingExecutor {
  calls: DeletionStoreEffect[] = [];
  async apply(effect: DeletionStoreEffect): Promise<DeletionStoreResult> {
    this.calls.push(effect);
    return 'purged';
  }
}

describe('FR-020 deletion is disabled in FIRST_SCHOOL_PORTAL_V1 (retain-and-restrict)', () => {
  it('BP-TENANT-DELETE-001 FR-020: execute answers RELEASE.OPERATION.DISABLED before touching any table or store', async () => {
    // No model is registered: any read or write would throw "unexpected model access".
    const prisma = serialPrisma({});
    const executor = new RecordingExecutor();
    const service = new DeletionPlanService(
      prisma,
      new NoCounselRetentionPolicy(),
      new UnknownLegalHolds(),
      new DeletionExecutionNotAdmitted(),
      executor,
    );
    const denied = await rejection(
      service.execute(TENANT, PLAN, ACTOR, { intent_id: 'x-1' }, T0),
    );
    expect(denied.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(denied.getStatus()).toBe(HttpStatus.NOT_FOUND);
    expect(executor.calls).toHaveLength(0);
  });

  it('BP-TENANT-DELETE-001 FR-020: a request flag cannot admit execution', async () => {
    const service = new DeletionPlanService(
      serialPrisma({}),
      new NoCounselRetentionPolicy(),
      new UnknownLegalHolds(),
      new DeletionExecutionNotAdmitted(),
      new UnconfiguredDeletionStoreExecutor(),
    );
    const flagged = { intent_id: 'x-2', force: true, admitted: true } as never;
    const denied = await rejection(
      service.execute(TENANT, PLAN, ACTOR, flagged, T0),
    );
    expect(denied.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });

  it('BP-TENANT-DELETE-001 FR-020: the legacy DELETE /platform/tenants/:id no longer decommissions; it names restriction and deletion plans', () => {
    const tenants = {
      update: jest.fn(),
      delete: jest.fn(),
      findUnique: jest.fn(),
    };
    const tenantsService = { deleteTenant: jest.fn(), createTenant: jest.fn() };
    const controller = new PlatformTenantsController(
      {} as never,
      tenantsService as never,
      {} as never,
      {} as never,
      { tenants } as never,
    );
    let thrown: unknown;
    try {
      controller.deleteTenant(TENANT);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    const error = thrown as DomainException;
    expect(error.code).toBe(ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED);
    expect(error.getStatus()).toBe(HttpStatus.GONE);
    expect(error.details).toEqual(
      expect.objectContaining({
        replacements: expect.arrayContaining([
          LEGACY_REPLACEMENTS.restrict,
          'POST /platform/tenants/:tenantId/deletion-plans',
        ]),
      }),
    );
    expect(tenantsService.deleteTenant).not.toHaveBeenCalled();
    expect(tenants.update).not.toHaveBeenCalled();
    expect(tenants.delete).not.toHaveBeenCalled();
  });
});
