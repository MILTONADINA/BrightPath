import { BadRequestException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { SupabaseGuard } from '../auth/supabase.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import {
  LMS_DISCUSSION_CAPABILITY_KEY,
  LmsDiscussionCapabilityGuard,
} from './lms-discussion-capability.guard';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import {
  MemoryDb,
  OTHER_SCHOOL,
  SCHOOL,
  TENANT,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';
import { LmsUnlockingEnablementGuard } from './lms-unlocking-enablement.guard';
import { LmsUnlockingGraphService } from './lms-unlocking-graph.service';
import { LmsUnlockingReadController } from './lms-unlocking-read.controller';
import { LmsUnlockingReadService } from './lms-unlocking-read.service';
import { LmsUnlockingStateService } from './lms-unlocking-state.service';

/** Capability source stub: grants exactly the listed ids in SCHOOL. */
function grants(ids: string[]): LmsDiscussionCapabilityService {
  return {
    has: jest.fn(async (_t: string, org: string, _a: string, id: string) =>
      org === SCHOOL ? ids.includes(id) : false,
    ),
    organizationsWith: jest.fn(async () => [SCHOOL]),
  } as unknown as LmsDiscussionCapabilityService;
}

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-014 / US-67.6 unlocking reads (OQ-67-PU-1..3, BP-BLUEPRINT-0662-AC-001)', () => {
  const teacher = uuid();
  const course = uuid();
  const A = '00000000-0000-4000-8000-00000000000a';
  const B = '00000000-0000-4000-8000-00000000000b';
  let db: MemoryDb;

  beforeEach(() => {
    db = new MemoryDb();
    db.tables.courses.push({ id: course, tenant_id: TENANT });
    for (const id of [A, B]) {
      db.tables.course_units.push({
        id,
        tenant_id: TENANT,
        course_id: course,
        deleted_at: null,
      });
    }
  });

  const reads = (capability = new LmsDiscussionCapabilityService()) =>
    new LmsUnlockingReadService(
      db.prisma(),
      new LmsUnlockingStateService(db.prisma()),
      capability,
    );

  describe('OQ-67-PU-1 viewer_capabilities on unlock-state', () => {
    it('is empty by default: the bound capability source grants nothing', async () => {
      const view = await reads().unlockState(actorOf(teacher), course, {
        organization_id: SCHOOL,
      });
      expect(view.viewer_capabilities).toEqual([]);
      expect(view.graph_version).toBe(0);
    });

    it('lists exactly the unlocking ids held in this school, in closed order', async () => {
      const capability = grants([CAP.OVERRIDE, CAP.GRAPH_WRITE, 'admin']);
      const view = await reads(capability).unlockState(
        actorOf(teacher),
        course,
        { organization_id: SCHOOL },
      );
      expect(view.viewer_capabilities).toEqual([
        'lms.unlocking.graph.write',
        'lms.unlocking.override',
      ]);
      for (const call of (capability.has as jest.Mock).mock.calls) {
        expect(call.slice(0, 3)).toEqual([TENANT, SCHOOL, teacher]);
      }
    });

    it('withholds an id when the capability source fails (deny by default)', async () => {
      const capability = {
        has: jest.fn().mockRejectedValue(new Error('source down')),
      } as unknown as LmsDiscussionCapabilityService;
      const view = await reads(capability).unlockState(
        actorOf(teacher),
        course,
        { organization_id: SCHOOL },
      );
      expect(view.viewer_capabilities).toEqual([]);
    });

    it('a school outside the caller scope is not found', async () => {
      expect(
        await codeOf(
          reads(grants([CAP.OVERRIDE])).unlockState(actorOf(teacher), course, {
            organization_id: OTHER_SCHOOL,
          }),
        ),
      ).toBe('LMS.DISCUSSION.NOT_FOUND');
    });
  });

  describe('OQ-67-PU-2 current prerequisite graph for the editor', () => {
    it('returns version 0 with no edges when no graph is saved', async () => {
      expect(
        await reads().prerequisites(actorOf(teacher), course, {
          organization_id: SCHOOL,
        }),
      ).toEqual({
        course_id: course,
        organization_id: SCHOOL,
        graph_version: 0,
        edges: [],
        saved_by: null,
        saved_at: null,
      });
    });

    it('returns the latest saved version so the next save uses the real base_version', async () => {
      const graphs = new LmsUnlockingGraphService(db.prisma());
      const save = (base: number, edges: Array<[string, string]>) =>
        graphs.saveGraph(actorOf(teacher), course, {
          intent_id: uuid(),
          organization_id: SCHOOL,
          base_version: base,
          edges: edges.map(([m, r]) => ({
            module_id: m,
            requires_module_id: r,
          })),
        });
      await save(0, [[A, B]]);
      await save(1, []);
      await save(2, [[B, A]]);
      const current = await reads().prerequisites(actorOf(teacher), course, {
        organization_id: SCHOOL,
      });
      expect(current.graph_version).toBe(3);
      expect(current.edges).toEqual([{ module_id: B, requires_module_id: A }]);
      expect(current.saved_by).toBe(teacher);
      expect(typeof current.saved_at).toBe('string');
      expect((await save(current.graph_version, [])).graph_version).toBe(4);
    });

    it('never reads another school graph of the same course', async () => {
      db.tables.lms_prerequisite_graph_versions.push({
        id: uuid(),
        tenant_id: TENANT,
        organization_id: OTHER_SCHOOL,
        course_id: course,
        version: 9,
        edges: [{ module_id: A, requires_module_id: B }],
        created_by: uuid(),
        created_at: new Date(),
      });
      const view = await reads().prerequisites(actorOf(teacher), course, {
        organization_id: SCHOOL,
      });
      expect(view.graph_version).toBe(0);
      expect(
        await codeOf(
          reads().prerequisites(actorOf(teacher), course, {
            organization_id: OTHER_SCHOOL,
          }),
        ),
      ).toBe('LMS.DISCUSSION.NOT_FOUND');
    });
  });

  describe('OQ-67-PU-3 retained override history', () => {
    const findMany = jest.fn();
    const service = () =>
      new LmsUnlockingReadService(
        { lms_unlock_overrides: { findMany } } as never,
        {} as LmsUnlockingStateService,
        new LmsDiscussionCapabilityService(),
      );
    const row = (n: number) => ({
      id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
      kind: n % 2 ? 'prerequisite' : 'completion',
      module_id: A,
      learner_id: n % 2 ? null : uuid(),
      corrected_version: n,
      reason: `reason ${n}`,
      actor_id: teacher,
      supersedes_id: null,
      created_at: new Date(Date.UTC(2026, 10, 1, 0, 0, n)),
    });

    beforeEach(() => findMany.mockReset());

    it('defaults to 25 per page, newest first, scoped by tenant, school and course', async () => {
      findMany.mockResolvedValue(
        Array.from({ length: 26 }, (_, i) => row(40 - i)),
      );
      const page = await service().overrideHistory(actorOf(teacher), course, {
        organization_id: SCHOOL,
      });
      const q = findMany.mock.calls[0][0];
      expect(q.where).toEqual({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_id: course,
      });
      expect(q.orderBy).toEqual([{ created_at: 'desc' }, { id: 'desc' }]);
      expect(q.take).toBe(26);
      expect(page.items).toHaveLength(25);
      expect(page.items[0]).toMatchObject({
        reason: 'reason 40',
        actor_id: teacher,
        corrected_version: 40,
        kind: 'completion',
      });
      expect(page.next_cursor).toEqual({
        after_created_at: page.items[24].created_at,
        after_id: page.items[24].id,
      });
    });

    it('caps the page at 100 and returns no cursor on the last page', async () => {
      findMany.mockResolvedValue([row(1)]);
      const page = await service().overrideHistory(actorOf(teacher), course, {
        organization_id: SCHOOL,
        limit: 500,
      });
      expect(findMany.mock.calls[0][0].take).toBe(101);
      expect(page.next_cursor).toBeNull();
      expect(page.items[0].learner_id).toBeNull();
    });

    it('continues strictly after the keyset cursor and filters by module', async () => {
      findMany.mockResolvedValue([]);
      const at = '2026-11-01T00:00:05.000Z';
      const id = row(5).id;
      await service().overrideHistory(actorOf(teacher), course, {
        organization_id: SCHOOL,
        module_id: B,
        after_created_at: at,
        after_id: id,
      });
      expect(findMany.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_id: course,
        module_id: B,
        OR: [
          { created_at: { lt: new Date(at) } },
          { created_at: new Date(at), id: { lt: id } },
        ],
      });
    });

    it('refuses half a cursor and a school outside the caller scope', async () => {
      await expect(
        service().overrideHistory(actorOf(teacher), course, {
          organization_id: SCHOOL,
          after_id: uuid(),
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(
        await codeOf(
          service().overrideHistory(actorOf(teacher), course, {
            organization_id: OTHER_SCHOOL,
          }),
        ),
      ).toBe('LMS.DISCUSSION.NOT_FOUND');
      expect(findMany).not.toHaveBeenCalled();
    });
  });

  describe('route gates', () => {
    it('both reads are separately enabled before the capability check', () => {
      expect(
        Reflect.getMetadata(GUARDS_METADATA, LmsUnlockingReadController),
      ).toEqual([
        SupabaseGuard,
        // Feature 66 FR-001: the shared LMS capability-profile guard.
        LmsCapabilityGuard,
        LmsUnlockingEnablementGuard,
        LmsDiscussionCapabilityGuard,
      ]);
    });

    it('the graph read needs graph.write and the history read needs override', () => {
      const proto = LmsUnlockingReadController.prototype;
      expect(
        Reflect.getMetadata(LMS_DISCUSSION_CAPABILITY_KEY, proto.prerequisites),
      ).toBe(CAP.GRAPH_WRITE);
      expect(
        Reflect.getMetadata(LMS_DISCUSSION_CAPABILITY_KEY, proto.overrides),
      ).toBe(CAP.OVERRIDE);
    });
  });
});
