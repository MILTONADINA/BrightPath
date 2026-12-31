import { TrackMaterialProgressDto } from './dto/material-progress.dto';
import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { MaterialProgressController } from './material-progress.controller';
import { MaterialProgressService } from './material-progress.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { UnauthorizedException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LmsDiscussionCapabilityGuard } from './lms-discussion-capability.guard';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import {
  MemoryDb,
  SCHOOL as F67_SCHOOL,
  TENANT as F67_TENANT,
  codeOf as f67CodeOf,
  holdsCapability,
  uuid as f67Uuid,
} from './lms-discussion.spec-helper';
import {
  LmsNoApprovedSequentialUnlockingEnablement,
  LmsUnlockingEnablementGuard,
} from './lms-unlocking-enablement.guard';
import { LmsUnlockingGraphService } from './lms-unlocking-graph.service';
import { LmsUnlockingOverrideService } from './lms-unlocking-override.service';
import { LmsUnlockingReadController } from './lms-unlocking-read.controller';
import { LmsUnlockingReadService } from './lms-unlocking-read.service';
import { LmsUnlockingStateService } from './lms-unlocking-state.service';
import { LmsUnlockingController } from './lms-unlocking.controller';

describe('MaterialProgressController', () => {
  let controller: MaterialProgressController;
  const service = { track: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MaterialProgressController],
      providers: [{ provide: MaterialProgressService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MaterialProgressController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates track with the dto and JWT subject', async () => {
    service.track.mockResolvedValue({ id: 'mp1' });
    const req: any = { user: { sub: 'u1', tenant_id: 't1' } };
    const dto = { progress: 75 };

    const result = await controller.track('m1', dto as any, req);

    expect(service.track).toHaveBeenCalledWith('m1', dto, 'u1');
    expect(result).toEqual({ id: 'mp1' });
  });

  it('rejects with 401 and never calls the service when JWT user absent', async () => {
    await expect(async () =>
      controller.track(
        'm1',
        Object.assign(new TrackMaterialProgressDto(), { progress: 10 }),
        authenticatedRequestFixture({}),
      ),
    ).rejects.toThrow(UnauthorizedException);
    expect(service.track).not.toHaveBeenCalled();
  });
});

describe('BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey', () => {
  it('BP-BLUEPRINT-0662-AC-001: Create a prerequisite cycle or stale completion proof and reorder modules', async () => {
    // Separately enabled: every unlocking route (writes and reads) runs the
    // enablement guard ahead of the capability guard, and the only bound
    // enablement source refuses.
    for (const controller of [
      LmsUnlockingController,
      LmsUnlockingReadController,
    ]) {
      // Feature 66 FR-001: the shared LMS capability-profile guard (the
      // 'discussion' release-profile capability) runs first.
      expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual([
        SupabaseGuard,
        LmsCapabilityGuard,
        LmsUnlockingEnablementGuard,
        LmsDiscussionCapabilityGuard,
      ]);
    }
    const teacherId = f67Uuid();
    const learnerId = f67Uuid();
    const course = f67Uuid();
    const disabled = new LmsUnlockingEnablementGuard(
      new LmsNoApprovedSequentialUnlockingEnablement(),
    ).canActivate(
      new ExecutionContextHost([
        {
          user: { sub: teacherId, tenant_id: F67_TENANT },
          params: { id: course },
        },
      ]),
    );
    expect(await f67CodeOf(disabled)).toBe('OPERATION.NOT_PERMITTED');

    // The joined journey behind the guards (as if separately enabled and the
    // capability guard had scoped the caller to one school).
    const db = new MemoryDb();
    const states = new LmsUnlockingStateService(db.prisma());
    const reads = new LmsUnlockingReadService(
      db.prisma(),
      states,
      new LmsDiscussionCapabilityService(),
    );
    const writes = new LmsUnlockingController(
      new LmsUnlockingGraphService(db.prisma()),
      reads,
      new LmsUnlockingOverrideService(db.prisma(), holdsCapability),
    );
    const readRoutes = new LmsUnlockingReadController(reads);
    const req = (sub: string) =>
      ({
        user: { sub, tenant_id: F67_TENANT },
        organizationScope: { tenantWide: false, organizationIds: [F67_SCHOOL] },
      }) as unknown as RoleScopedRequest;
    const A = '00000000-0000-4000-8000-00000000000a';
    const B = '00000000-0000-4000-8000-00000000000b';
    db.tables.courses.push({ id: course, tenant_id: F67_TENANT });
    for (const [id, order] of [
      [A, 1],
      [B, 2],
    ] as const) {
      db.tables.course_units.push({
        id,
        tenant_id: F67_TENANT,
        course_id: course,
        deleted_at: null,
        order_number: order,
      });
    }
    const graph = (base: number, edges: Array<[string, string]>) =>
      writes.saveGraph(
        course,
        {
          intent_id: f67Uuid(),
          organization_id: F67_SCHOOL,
          base_version: base,
          edges: edges.map(([m, r]) => ({
            module_id: m,
            requires_module_id: r,
          })),
        },
        req(teacherId),
      );

    // The teacher saves a cycle: rejected with the offending edge named.
    expect(
      await f67CodeOf(
        graph(0, [
          [A, B],
          [B, A],
        ]),
      ),
    ).toBe('LMS.PREREQUISITE.CYCLE');
    // The editor starts from the real base version and saves A requires B.
    const current = await readRoutes.prerequisites(
      course,
      { organization_id: F67_SCHOOL },
      req(teacherId),
    );
    expect(current.graph_version).toBe(0);
    expect(await graph(current.graph_version, [[A, B]])).toEqual({
      graph_version: 1,
      course_id: course,
    });

    // A stale proof (superseded) and a known revocation exist for B.
    for (const [version, revoked] of [
      [1, false],
      [2, true],
    ] as const) {
      db.tables.lms_completion_evidence.push({
        id: f67Uuid(),
        tenant_id: F67_TENANT,
        organization_id: F67_SCHOOL,
        course_id: course,
        module_id: B,
        learner_id: learnerId,
        evidence_version: version,
        source: 'offline_sync',
        revoked_at: revoked ? new Date() : null,
      });
    }
    // The layout is reordered; the learner opens A: still locked.
    db.tables.course_units.reverse();
    const view = await writes.state(
      course,
      { organization_id: F67_SCHOOL },
      req(learnerId),
    );
    expect(view.modules.find((m) => m.module_id === A)).toEqual({
      module_id: A,
      unlocked: false,
      blocked_by: [B],
    });
    // No grant source exists, so the viewer is shown no unlocking authority.
    expect(view.viewer_capabilities).toEqual([]);

    // A fresh authoritative correction is selected; revoked rows stay intact.
    db.tables.lms_completion_evidence.push({
      id: f67Uuid(),
      tenant_id: F67_TENANT,
      organization_id: F67_SCHOOL,
      course_id: course,
      module_id: B,
      learner_id: learnerId,
      evidence_version: 3,
      source: 'offline_sync',
      revoked_at: null,
    });
    const recorded = await writes.override(
      course,
      {
        intent_id: f67Uuid(),
        organization_id: F67_SCHOOL,
        kind: 'completion',
        module_id: B,
        learner_id: learnerId,
        corrected_version: 3,
        reason: 'Revocation recorded in error',
      },
      req(teacherId),
    );
    const after = await writes.state(
      course,
      { organization_id: F67_SCHOOL },
      req(learnerId),
    );
    expect(after.modules.find((m) => m.module_id === A)?.unlocked).toBe(true);
    const history = await readRoutes.overrides(
      course,
      { organization_id: F67_SCHOOL },
      req(teacherId),
    );
    expect(history.items).toHaveLength(1);
    expect(history.items[0]).toMatchObject({
      id: recorded.override_id,
      actor_id: teacherId,
      reason: 'Revocation recorded in error',
      corrected_version: 3,
      kind: 'completion',
    });
    expect(history.next_cursor).toBeNull();
  });
});
