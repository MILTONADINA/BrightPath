import { governedResearchFixture } from './university-governance-readers.spec-helper';
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchAccessService } from './university-research-access.service';
import { UniversityResearchAuthorityService } from './university-research-authority.service';
import { ResearchAuthorityStatusQueryDto } from './dto/university-research-authority.dto';

/**
 * FR-001 / FR-002 / US-77.1 - per-action authority verdicts through
 * UniversityResearchAuthorityService. Each authority kind comes from its own record;
 * one kind never satisfies another; a denial names the missing decision; no research
 * family is active unless an explicit profile row activates it.
 */
const TENANT = 'tenant-1';
const ORG = 'org-a';
const PROJECT = 'proj-1';
const SUPERVISOR = 'staff-sup';
const CONTEXT = universityTestContext(TENANT, 'user-1', 'hod', ORG);
const PAST = new Date('2020-01-01T00:00:00Z');

const project = {
  id: PROJECT,
  supervisor_id: SUPERVISOR,
  proposal_version: 2,
  student_program_enrollments: {
    student_id: 'student-1',
    program_id: 'prog-1',
    programs: { organization_id: ORG },
  },
};

describe('FR-001 / FR-002 / US-77.1 research authority status (UniversityResearchAuthorityService)', () => {
  let service: UniversityResearchAuthorityService;

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    ...governedResearchFixture(),
    research_panel_members: { findFirst: jest.fn() },
    research_proposal_versions: { findMany: jest.fn() },
    research_ethics_approvals: { findMany: jest.fn() },
    supervisor_assignments: { findMany: jest.fn() },
    examiner_appointments: { findMany: jest.fn() },
    research_results: { findMany: jest.fn() },
    research_family_activations: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchAuthorityService,
        UniversityResearchAccessService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchAuthorityService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: SUPERVISOR });
    mockPrisma.research_panel_members.findFirst.mockResolvedValue(null);
    mockPrisma.research_proposal_versions.findMany.mockResolvedValue([]);
    mockPrisma.research_ethics_approvals.findMany.mockResolvedValue([]);
    mockPrisma.supervisor_assignments.findMany.mockResolvedValue([]);
    mockPrisma.examiner_appointments.findMany.mockResolvedValue([]);
    mockPrisma.research_results.findMany.mockResolvedValue([]);
    mockPrisma.research_family_activations.findMany.mockResolvedValue([]);
  });

  const action = (
    view: Awaited<ReturnType<UniversityResearchAuthorityService['status']>>,
    name: string,
  ) => view.actions.find((entry) => entry.action === name);

  it('FR-002 names the missing decision for every dependent action when nothing is decided', async () => {
    const view = await service.status(CONTEXT, PROJECT, undefined);

    expect(action(view, 'supervise')).toEqual({
      action: 'supervise',
      allowed: false,
      missing: ['supervision'],
      pending_decision: 'supervision',
    });
    expect(action(view, 'collect_participant_data')).toMatchObject({
      allowed: false,
      missing: ['ethics', 'safety'],
      pending_decision: 'ethics',
    });
  });

  it('US-77.1 never lets an approved proposal stand in for ethics, safety, supervision or examination', async () => {
    mockPrisma.research_proposal_versions.findMany.mockResolvedValue([
      { version: 2, recorded_at: PAST },
    ]);

    const view = await service.status(CONTEXT, PROJECT, undefined);

    expect(view.actions.every((entry) => !entry.allowed)).toBe(true);
    expect(action(view, 'collect_participant_data')?.pending_decision).toBe(
      'ethics',
    );
  });

  it('FR-001 allows each action only from its own authority record', async () => {
    mockPrisma.supervisor_assignments.findMany.mockResolvedValue([
      { valid_from: PAST, valid_to: null, proposal_version: 2 },
    ]);
    mockPrisma.examiner_appointments.findMany.mockResolvedValue([
      { created_at: PAST },
    ]);

    const view = await service.status(CONTEXT, PROJECT, undefined);

    expect(action(view, 'supervise')?.allowed).toBe(true);
    expect(action(view, 'examine')?.allowed).toBe(true);
    expect(action(view, 'grant_award')?.allowed).toBe(false);
  });

  it('FR-002 keeps collection pending on safety when only ethics is approved (separate authorities)', async () => {
    mockPrisma.research_ethics_approvals.findMany.mockResolvedValue([
      { state: 'active', valid_from: PAST, valid_to: null },
    ]);

    const view = await service.status(
      CONTEXT,
      PROJECT,
      'collect_participant_data',
    );

    expect(view.actions).toEqual([
      {
        action: 'collect_participant_data',
        allowed: false,
        missing: ['safety'],
        pending_decision: 'safety',
      },
    ]);
  });

  it('FR-002 denies on a suspended or revoked ethics approval and on an unknown stored state', async () => {
    for (const state of ['suspended', 'revoked', 'something-else']) {
      mockPrisma.research_ethics_approvals.findMany.mockResolvedValue([
        { state, valid_from: PAST, valid_to: null },
      ]);
      const view = await service.status(
        CONTEXT,
        PROJECT,
        'collect_participant_data',
      );
      expect(view.actions[0].missing).toContain('ethics');
    }
  });

  it('FR-001 reports every research family as an inactive candidate unless a profile row activates it', async () => {
    const inactive = await service.status(CONTEXT, PROJECT, 'supervise');
    expect(inactive.families).toEqual([
      { family: 'BP-RESEARCH-001', status: 'candidate', active: false },
      { family: 'BP-TVET-COMPETENCY-001', status: 'candidate', active: false },
    ]);

    mockPrisma.research_family_activations.findMany.mockResolvedValue([
      { family: 'BP-RESEARCH-001' },
    ]);
    const active = await service.status(CONTEXT, PROJECT, 'supervise');
    expect(active.families[0]).toMatchObject({
      family: 'BP-RESEARCH-001',
      active: true,
    });
    expect(active.families[1].active).toBe(false);
  });

  it('FR-022 reads every authority source inside tenant and school predicates', async () => {
    await service.status(CONTEXT, PROJECT, undefined);

    const scoped = expect.objectContaining({
      tenant_id: TENANT,
      organization_id: ORG,
    });
    for (const model of [
      mockPrisma.research_proposal_versions,
      mockPrisma.research_ethics_approvals,
      mockPrisma.supervisor_assignments,
      mockPrisma.examiner_appointments,
      mockPrisma.research_results,
      mockPrisma.research_family_activations,
    ]) {
      expect(model.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: scoped, take: 100 }),
      );
    }
  });

  it('FR-022 refuses a caller with no live supervision relationship and reads no authority record', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'someone-else' });

    await expect(
      service.status(CONTEXT, PROJECT, undefined),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
      }),
    });
    expect(
      mockPrisma.research_ethics_approvals.findMany,
    ).not.toHaveBeenCalled();
  });

  it('FR-002 validates the action query against the closed action list', async () => {
    const good = Object.assign(new ResearchAuthorityStatusQueryDto(), {
      action: 'examine',
    });
    const bad = Object.assign(new ResearchAuthorityStatusQueryDto(), {
      action: 'approve_everything',
    });
    expect(await validate(good)).toHaveLength(0);
    expect((await validate(bad)).map((error) => error.property)).toEqual([
      'action',
    ]);
  });
});
