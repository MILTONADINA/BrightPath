import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { MaterialProgressService } from './material-progress.service';
import { PrismaService } from '../prisma/prisma.service';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import {
  MemoryDb,
  SCHOOL as F67_SCHOOL,
  TENANT as F67_TENANT,
  actorOf as f67ActorOf,
  holdsCapability,
  uuid as f67Uuid,
} from './lms-discussion.spec-helper';
import { LmsUnlockingGraphService } from './lms-unlocking-graph.service';
import { LmsUnlockingOverrideService } from './lms-unlocking-override.service';
import { LmsUnlockingReadService } from './lms-unlocking-read.service';
import { LmsUnlockingStateService } from './lms-unlocking-state.service';

describe('MaterialProgressService', () => {
  let service: MaterialProgressService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      students: { findFirst: jest.fn() },
      student_enrollments: { findMany: jest.fn() },
      student_course_enrollments: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      course_materials: { findFirst: jest.fn() },
      material_progress: { upsert: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialProgressService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(MaterialProgressService);
  });

  afterEach(() => jest.clearAllMocks());

  function happyPath() {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.student_enrollments.findMany.mockResolvedValue([
      { class_sections: { class_id: 'class-a' } },
    ]);
    prisma.course_materials.findFirst.mockResolvedValue({ id: 'm1' });
    prisma.material_progress.upsert.mockResolvedValue({ id: 'mp1' });
  }

  it('upserts progress keyed on (material_id, student_id) and marks complete at 100', async () => {
    happyPath();

    const out = await service.track('m1', { progress: 100 }, 'u1');

    expect(out).toEqual({ id: 'mp1' });
    expect(prisma.course_materials.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.course_materials.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'm1',
        tenant_id: 't1',
        OR: [{ class_id: { in: ['class-a'] } }],
        publication_state: 'published',
      },
      select: { id: true },
    });
    const arg = prisma.material_progress.upsert.mock.calls[0][0];
    expect(arg.where).toEqual({
      material_id_student_id: { material_id: 'm1', student_id: 'stud1' },
    });
    expect(arg.create).toEqual(
      expect.objectContaining({
        tenant_id: 't1',
        material_id: 'm1',
        student_id: 'stud1',
        completed: true,
      }),
    );
    expect(String(arg.create.progress_percent)).toBe('100');
  });

  it('increments time_spent on update when provided', async () => {
    happyPath();
    await service.track('m1', { progress: 40, time_spent_seconds: 30 }, 'u1');
    const arg = prisma.material_progress.upsert.mock.calls[0][0];
    expect(arg.update.time_spent_seconds).toEqual({ increment: 30 });
    expect(arg.update.completed).toBe(false);
  });

  it('rejects progress for material outside the student enrolled class', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.student_enrollments.findMany.mockResolvedValue([
      { class_sections: { class_id: 'class-a' } },
    ]);
    prisma.course_materials.findFirst.mockImplementation(({ where }: any) =>
      where.OR ? null : { id: 'foreign-class-material' },
    );
    prisma.material_progress.upsert.mockResolvedValue({
      id: 'foreign-progress-leak',
    });

    await expect(
      service.track('foreign-material', { progress: 10 }, 'u1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.course_materials.findFirst).toHaveBeenCalledTimes(1);
    expect(prisma.course_materials.findFirst.mock.calls[0][0].where).toEqual({
      id: 'foreign-material',
      tenant_id: 't1',
      OR: [{ class_id: { in: ['class-a'] } }],
      publication_state: 'published',
    });
    expect(prisma.material_progress.upsert).toHaveBeenCalledTimes(0);
  });

  it('allows progress on a course-only material for an active course enrollment', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'course-student-tag' });
    prisma.student_enrollments.findMany.mockResolvedValue([]);
    prisma.student_course_enrollments.findMany.mockResolvedValue([
      { course_id: 'course-progress-tag' },
    ]);
    prisma.course_materials.findFirst.mockResolvedValue({
      id: 'course-material-progress-tag',
    });
    prisma.material_progress.upsert.mockResolvedValue({ id: 'progress-tag' });

    await expect(
      service.track('course-material-progress-tag', { progress: 25 }, 'u1'),
    ).resolves.toEqual({ id: 'progress-tag' });
    expect(prisma.course_materials.findFirst.mock.calls[0][0].where.OR).toEqual(
      [{ class_id: null, course_id: { in: ['course-progress-tag'] } }],
    );
  });

  it('fails closed without a current enrolment before querying material', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.student_enrollments.findMany.mockResolvedValue([]);

    await expect(
      service.track('unreachable-material', { progress: 10 }, 'u1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.course_materials.findFirst).toHaveBeenCalledTimes(0);
    expect(prisma.material_progress.upsert).toHaveBeenCalledTimes(0);
  });

  it('throws 404 when the caller has no student record', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue(null);

    await expect(
      service.track('m1', { progress: 10 }, 'u1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a caller with no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(
      service.track('m1', { progress: 10 }, 'u1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });
});

describe('BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives', () => {
  it('BP-BLUEPRINT-0662-AC-001: Create a prerequisite cycle or stale completion proof and reorder modules', async () => {
    const db = new MemoryDb();
    const graphs = new LmsUnlockingGraphService(db.prisma());
    const states = new LmsUnlockingStateService(db.prisma());
    const overrides = new LmsUnlockingOverrideService(
      db.prisma(),
      holdsCapability,
    );
    const reads = new LmsUnlockingReadService(
      db.prisma(),
      states,
      new LmsDiscussionCapabilityService(),
    );
    const teacher = f67ActorOf(f67Uuid());
    const learnerId = f67Uuid();
    const learner = f67ActorOf(learnerId);
    const course = f67Uuid();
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
    const save = (base: number, edges: Array<[string, string]>) =>
      graphs.saveGraph(teacher, course, {
        intent_id: f67Uuid(),
        organization_id: F67_SCHOOL,
        base_version: base,
        edges: edges.map(([m, r]) => ({ module_id: m, requires_module_id: r })),
      });

    // Given A requires B and B requires A: the cycle is rejected at save
    // with the offending edge named, and nothing is stored.
    let caught: unknown;
    await save(0, [
      [A, B],
      [B, A],
    ]).catch((e: unknown) => (caught = e));
    const body = (
      caught as { getResponse: () => { code: string; details: unknown } }
    ).getResponse();
    expect(body.code).toBe('LMS.PREREQUISITE.CYCLE');
    expect(body.details).toEqual({
      edge: { module_id: B, requires_module_id: A },
    });
    expect(db.count('lms_prerequisite_graph_versions')).toBe(0);

    // The acyclic graph A requires B is saved from the real base version.
    const base = await reads.prerequisites(teacher, course, {
      organization_id: F67_SCHOOL,
    });
    expect(base.graph_version).toBe(0);
    await save(base.graph_version, [[A, B]]);

    // A stale (superseded) and a revoked completion proof for B exist.
    const evidence = (version: number, revoked: boolean) => ({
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
    db.tables.lms_completion_evidence.push(
      evidence(1, false),
      evidence(2, true),
    );

    // When the modules are reordered in the layout and the learner opens A.
    db.tables.course_units.forEach((u) => {
      u.order_number = u.id === A ? 2 : 1;
    });
    db.tables.course_units.reverse();
    const locked = await states.state(learner, course, {
      organization_id: F67_SCHOOL,
    });
    // Then neither layout order nor the stale or revoked proof unlocks A.
    expect(locked.modules.find((m) => m.module_id === A)).toEqual({
      module_id: A,
      unlocked: false,
      blocked_by: [B],
    });
    expect(locked.modules.find((m) => m.module_id === B)?.unlocked).toBe(true);

    // And an authorized override corrects the completion version, with
    // history retained (append-only, superseding chain).
    // The two overrides below must not share a millisecond: the database clock
    // is finer, and a tie would order them by their random ids.
    let tick = 0;
    db.databaseNow = () => new Date(Date.now() + (tick += 1));
    db.tables.lms_completion_evidence.push(evidence(3, false));
    const first = await overrides.override(teacher, course, {
      intent_id: f67Uuid(),
      organization_id: F67_SCHOOL,
      kind: 'completion',
      module_id: B,
      learner_id: learnerId,
      corrected_version: 3,
      reason: 'Revocation recorded in error',
    });
    const opened = await states.state(learner, course, {
      organization_id: F67_SCHOOL,
    });
    expect(opened.modules.find((m) => m.module_id === A)?.unlocked).toBe(true);
    const second = await overrides.override(teacher, course, {
      intent_id: f67Uuid(),
      organization_id: F67_SCHOOL,
      kind: 'completion',
      module_id: B,
      learner_id: learnerId,
      corrected_version: 2,
      reason: 'Restore the revocation',
    });
    expect(second.supersedes_id).toBe(first.override_id);
    expect(db.count('lms_unlock_overrides')).toBe(2);
    const relocked = await states.state(learner, course, {
      organization_id: F67_SCHOOL,
    });
    expect(relocked.modules.find((m) => m.module_id === A)?.unlocked).toBe(
      false,
    );
    // No layout change created a graph version or a migration instruction.
    expect(db.count('lms_prerequisite_graph_versions')).toBe(1);
  });
});
