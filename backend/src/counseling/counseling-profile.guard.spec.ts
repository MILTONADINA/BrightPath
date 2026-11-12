import { ExecutionContext, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  CounselingOperation,
  CounselingProfileGuard,
  COUNSELING_OPERATION_KEY,
  ENABLED_COUNSELING_OPERATIONS,
} from './counseling-profile.guard';
import { CounselingController } from './counseling.controller';
import { CounselingQueriesController } from './counseling-queries.controller';
import { CounselingActionsController } from './counseling-actions.controller';
import { WelfareRecordsController } from './welfare-records.controller';
import { CounselingCaseNotesController } from './counseling-case-notes.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CounselingCapabilityGuard } from './counseling-capability.guard';
import { AuditService } from '../audit/audit.service';

describe('counseling profile guard (FR-009)', () => {
  const requestFor = (user: Record<string, unknown> | undefined) => ({
    user,
  });

  const contextFor = (request: unknown) =>
    ({
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  const guardFor = (
    operationId: string | undefined,
    audit = { log: jest.fn() },
  ) => {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) =>
        key === COUNSELING_OPERATION_KEY ? operationId : undefined,
      ),
    };
    const guard = new CounselingProfileGuard(
      reflector as unknown as Reflector,
      audit as unknown as AuditService,
    );
    return { guard, audit };
  };

  const actor = { sub: 'user-1', tenant_id: 'tenant-1' };
  const context = contextFor(requestFor(actor));

  it('FR-009: the first release profile admits no counseling operation', () => {
    expect(ENABLED_COUNSELING_OPERATIONS.size).toBe(0);
  });

  it('FR-009: denies a declared counseling operation the profile does not admit, with a registered code and no identifiers', () => {
    const { guard } = guardFor('counseling.sessions');
    let thrown: unknown;
    try {
      guard.canActivate(context);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(NotFoundException);
    const body = (thrown as NotFoundException).getResponse() as Record<
      string,
      unknown
    >;
    expect(body).toEqual({
      statusCode: 404,
      error: 'Not Found',
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'This operation is not enabled by the active release profile.',
    });
  });

  it('FR-009: fails closed for a counseling route that declares no operation id', () => {
    expect(() => guardFor(undefined).guard.canActivate(context)).toThrow(
      NotFoundException,
    );
  });

  it('FR-008: a profile denial writes one audit fact carrying operation and scope only', () => {
    const { guard, audit } = guardFor('counseling.welfare-records');
    const bodyWithNoteText = {
      body: 'learner disclosed a private matter',
      notes: 'confidential',
    };
    const denied = contextFor({ ...requestFor(actor), ...bodyWithNoteText });
    expect(() => guard.canActivate(denied)).toThrow(NotFoundException);
    expect(audit.log).toHaveBeenCalledTimes(1);
    expect(audit.log).toHaveBeenCalledWith({
      tenantId: 'tenant-1',
      userId: 'user-1',
      action: 'READ',
      resourceType: 'CounselingOperation',
      changes: {
        scope: 'profile_denied',
        operation: 'counseling.welfare-records',
        category: 'welfare',
        purpose: 'release_profile.admission',
      },
    });
    const logged = JSON.stringify(audit.log.mock.calls);
    expect(logged).not.toContain('private matter');
    expect(logged).not.toContain('confidential');
  });

  it('FR-008: a denial with no verified tenant is refused rather than logged unattributed', () => {
    const { guard, audit } = guardFor('counseling.sessions');
    expect(() =>
      guard.canActivate(contextFor(requestFor(undefined))),
    ).toThrow();
    expect(audit.log).not.toHaveBeenCalled();
  });

  it('FR-009: every counseling controller is guarded by the profile check before auth and roles', () => {
    const legacy = [
      CounselingController,
      CounselingQueriesController,
      CounselingActionsController,
      WelfareRecordsController,
    ];
    const controllers = [...legacy, CounselingCaseNotesController];
    for (const controller of controllers) {
      const guards = Reflect.getMetadata('__guards__', controller) as unknown[];
      // FR-007: the legacy routes are gated by capability, not by a role list.
      expect(guards).toEqual([
        SupabaseGuard,
        CounselingProfileGuard,
        legacy.includes(controller) ? CounselingCapabilityGuard : RolesGuard,
      ]);
      expect(Reflect.getMetadata(COUNSELING_OPERATION_KEY, controller)).toEqual(
        expect.any(String),
      );
    }
  });

  it('FR-009: the operation decorator records the declared operation id', () => {
    class Probe {}
    CounselingOperation('counseling.probe')(Probe);
    expect(Reflect.getMetadata(COUNSELING_OPERATION_KEY, Probe)).toBe(
      'counseling.probe',
    );
  });
});
