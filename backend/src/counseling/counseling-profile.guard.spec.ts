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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('counseling profile guard (FR-009)', () => {
  const context = {
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;

  const guardFor = (operationId: string | undefined) => {
    const reflector = {
      getAllAndOverride: jest.fn((key: string) =>
        key === COUNSELING_OPERATION_KEY ? operationId : undefined,
      ),
    };
    return new CounselingProfileGuard(reflector as unknown as Reflector);
  };

  it('FR-009: the first release profile admits no counseling operation', () => {
    expect(ENABLED_COUNSELING_OPERATIONS.size).toBe(0);
  });

  it('FR-009: denies a declared counseling operation the profile does not admit, with a registered code and no identifiers', () => {
    const guard = guardFor('counseling.sessions');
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
    expect(() => guardFor(undefined).canActivate(context)).toThrow(
      NotFoundException,
    );
  });

  it('FR-009: every counseling controller is guarded by the profile check before auth and roles', () => {
    const controllers = [
      CounselingController,
      CounselingQueriesController,
      CounselingActionsController,
      WelfareRecordsController,
    ];
    for (const controller of controllers) {
      const guards = Reflect.getMetadata('__guards__', controller) as unknown[];
      expect(guards).toEqual([
        CounselingProfileGuard,
        SupabaseGuard,
        RolesGuard,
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
