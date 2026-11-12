import {
  PATH_METADATA,
  METHOD_METADATA,
  GUARDS_METADATA,
} from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { TimetableCapabilityGuard } from './timetable-capability.guard';
import { TimetableVersionDraftController } from './timetable-version-draft.controller';
import { TimetableVersionExceptionController } from './timetable-version-exception.controller';
import { TimetableVersionPolicyController } from './timetable-version-policy.controller';
import { TimetableVersionPublishController } from './timetable-version-publish.controller';
import { TimetableVersionViewController } from './timetable-version-view.controller';
import { TimetableVersionWithdrawController } from './timetable-version-withdraw.controller';
import {
  ACTOR,
  DRAFT,
  INTENT,
  ORG,
  PERIOD,
  SCOPE,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

const req = {
  user: { sub: ACTOR, tenant_id: TENANT },
  organizationScope: SCOPE,
} as never;
const service = () => ({
  createDraft: jest.fn().mockReturnValue('createDraft'),
  get: jest.fn().mockReturnValue('get'),
  saveEntries: jest.fn().mockReturnValue('saveEntries'),
  validate: jest.fn().mockReturnValue('validate'),
  publish: jest.fn().mockReturnValue('publish'),
  deliveries: jest.fn().mockReturnValue('deliveries'),
  withdraw: jest.fn().mockReturnValue('withdraw'),
  record: jest.fn().mockReturnValue('record'),
  create: jest.fn().mockReturnValue('create'),
  current: jest.fn().mockReturnValue('current'),
  project: jest.fn().mockReturnValue('project'),
  report: jest.fn().mockReturnValue('report'),
});

const route = (target: object, key: string) => ({
  method: Reflect.getMetadata(
    METHOD_METADATA,
    (target as Record<string, object>)[key],
  ),
  path: Reflect.getMetadata(
    PATH_METADATA,
    (target as Record<string, object>)[key],
  ),
});

describe('FR-010 / FR-012 controllers: every route is authenticated, school-scoped and capability-guarded, and delegates with the caller identity', () => {
  const identity = [ACTOR, TENANT, SCOPE];

  it('FR-010 wires SupabaseGuard, RolesGuard then TimetableCapabilityGuard on every controller, with candidate roles only for scope building', () => {
    for (const controller of [
      TimetableVersionDraftController,
      TimetableVersionPublishController,
      TimetableVersionWithdrawController,
      TimetableVersionExceptionController,
      TimetableVersionPolicyController,
      TimetableVersionViewController,
    ]) {
      expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual([
        SupabaseGuard,
        RolesGuard,
        TimetableCapabilityGuard,
      ]);
      expect(Reflect.getMetadata(ROLES_KEY, controller).length).toBeGreaterThan(
        0,
      );
    }
  });

  it('FR-010 publishes the proposed routes: draft, validate, publish, withdraw, exceptions, current, utilization', () => {
    expect(route(TimetableVersionDraftController.prototype, 'create')).toEqual({
      method: RequestMethod.POST,
      path: '/',
    });
    expect(route(TimetableVersionDraftController.prototype, 'save')).toEqual({
      method: RequestMethod.PUT,
      path: ':id/entries',
    });
    expect(
      route(TimetableVersionDraftController.prototype, 'validate'),
    ).toEqual({ method: RequestMethod.POST, path: ':id/validate' });
    expect(
      route(TimetableVersionPublishController.prototype, 'publish'),
    ).toEqual({ method: RequestMethod.POST, path: 'drafts/:id/publish' });
    expect(
      route(TimetableVersionWithdrawController.prototype, 'withdraw'),
    ).toEqual({ method: RequestMethod.POST, path: ':id/withdraw' });
    expect(
      route(TimetableVersionExceptionController.prototype, 'record'),
    ).toEqual({ method: RequestMethod.POST, path: ':id/exceptions' });
    expect(route(TimetableVersionViewController.prototype, 'current')).toEqual({
      method: RequestMethod.GET,
      path: 'current',
    });
    expect(
      route(TimetableVersionViewController.prototype, 'utilizationReport'),
    ).toEqual({ method: RequestMethod.GET, path: 'utilization' });
    expect(
      route(TimetableVersionPublishController.prototype, 'deliveries'),
    ).toEqual({ method: RequestMethod.GET, path: 'versions/:id/deliveries' });
  });

  it('FR-010 draft controller delegates to the draft service only', () => {
    const drafts = service();
    const controller = new TimetableVersionDraftController(drafts as never);
    const dto = { intent_id: INTENT } as never;
    expect(controller.create(req, dto)).toBe('createDraft');
    expect(controller.get(req, DRAFT)).toBe('get');
    expect(controller.save(req, DRAFT, dto)).toBe('saveEntries');
    expect(controller.validate(req, DRAFT)).toBe('validate');
    expect(drafts.createDraft).toHaveBeenCalledWith(...identity, dto);
    expect(drafts.saveEntries).toHaveBeenCalledWith(...identity, DRAFT, dto);
    expect(drafts.validate).toHaveBeenCalledWith(...identity, DRAFT);
    expect(drafts.publish).not.toHaveBeenCalled();
  });

  it('FR-012 the publish controller is the only one that publishes; withdraw never reaches publish', () => {
    const publication = service();
    const withdrawals = service();
    const dto = { intent_id: INTENT, base_version: 1 } as never;
    expect(
      new TimetableVersionPublishController(publication as never).publish(
        req,
        DRAFT,
        dto,
      ),
    ).toBe('publish');
    expect(publication.publish).toHaveBeenCalledWith(...identity, DRAFT, dto);
    expect(
      new TimetableVersionPublishController(publication as never).deliveries(
        req,
        VERSION,
        {},
      ),
    ).toBe('deliveries');
    expect(
      new TimetableVersionWithdrawController(withdrawals as never).withdraw(
        req,
        VERSION,
        dto,
      ),
    ).toBe('withdraw');
    expect(withdrawals.withdraw).toHaveBeenCalledWith(
      ...identity,
      VERSION,
      dto,
    );
    expect(withdrawals.publish).not.toHaveBeenCalled();
  });

  it('FR-013 view, exception and policy controllers pass the school scope the capability guard narrowed', () => {
    const view = service();
    const exceptions = service();
    const policies = service();
    const viewController = new TimetableVersionViewController(
      view as never,
      view as never,
      view as never,
    );
    expect(viewController.current(req, { scope: 'mine' })).toBe('current');
    expect(viewController.projectStudent(req, 'student-1', PERIOD)).toBe(
      'project',
    );
    expect(
      viewController.utilizationReport(req, {
        period_id: PERIOD,
        from: '2026-09-07',
        to: '2026-09-30',
      }),
    ).toBe('report');
    expect(view.current).toHaveBeenCalledWith(...identity, { scope: 'mine' });
    expect(view.project).toHaveBeenCalledWith(...identity, 'student-1', PERIOD);
    const dto = { intent_id: INTENT } as never;
    expect(
      new TimetableVersionExceptionController(exceptions as never).record(
        req,
        DRAFT,
        dto,
      ),
    ).toBe('record');
    expect(exceptions.record).toHaveBeenCalledWith(...identity, DRAFT, dto);
    const policyController = new TimetableVersionPolicyController(
      policies as never,
    );
    expect(policyController.create(req, dto)).toBe('create');
    expect(policyController.current(req)).toBe('current');
    expect(ORG).toBeDefined();
  });
});
