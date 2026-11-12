import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  DenyAllPlacementGrantSource,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { TvetPlacementSupervisionController } from './tvet-placement-supervision.controller';
import { TvetPlacementSupervisionService } from './tvet-placement-supervision.service';
import { TvetLogbookAttestController } from './tvet-logbook-attest.controller';
import { TvetLogbookAttestService } from './tvet-logbook-attest.service';

const TENANT = 'tenant-a';
const ORG = 'org-1';
const PLACEMENT = '11111111-1111-4111-8111-111111111111';
const ENTRY = '22222222-2222-4222-8222-222222222222';
const SUPERVISOR = 'sup-1';
const REPLACEMENT = 'sup-2';
const LEARNER = 'learner-profile-1';
const COORDINATOR = 'coord-1';
const ASSIGNMENT = 'assign-1';

const ASSIGN_INPUT = {
  intent_id: 'intent-supervisor-assign-01',
  kind: 'staff' as const,
  staff_user_id: SUPERVISOR,
  reason: 'Appointed by the placement coordinator',
};
const ATTEST_INPUT = {
  entry_version: 2,
  intent_id: 'intent-supervisor-attest-01',
  signature: 'I observed this work',
};

const entryRow = (status = 'ongoing') => ({
  attachment_id: PLACEMENT,
  entry_version: 2,
  entry_date: new Date('2026-02-02T00:00:00.000Z'),
  week_number: 5,
  hours_worked: 8,
  activities_description: 'Wired a distribution board',
  skills_learned: null,
  supervisor_comments: null,
  supervisor_signature_url: null,
  industry_attachments: { status, students: { organization_id: ORG } },
});

const assignmentRow = (overrides: Record<string, unknown> = {}) => ({
  id: ASSIGNMENT,
  kind: 'staff',
  staff_user_id: SUPERVISOR,
  external_contact_name: null,
  reason: ASSIGN_INPUT.reason,
  intent_id: 'intent-earlier',
  valid_from: new Date('2026-01-01T00:00:00.000Z'),
  valid_to: null,
  ...overrides,
});

function request(sub: string, roles: string[]): Request {
  return {
    user: { tenant_id: TENANT, sub },
    authorizedRoles: roles,
    authorizedRoleRows: [{ role: roles[0], organization_id: ORG }],
  } as unknown as Request;
}

describe('FR-009 supervisor of record, supervisor attestation and disputed-entry hold', () => {
  let supervision: TvetPlacementSupervisionController;
  let learnerAttest: TvetLogbookAttestController;
  let audit: { logAwait: jest.Mock };
  let grants: { granted: jest.Mock };
  let prisma: {
    industry_attachments: { findFirst: jest.Mock };
    user_roles: { findFirst: jest.Mock };
    students: { findFirst: jest.Mock };
    attachment_logbooks: { findFirst: jest.Mock; count: jest.Mock };
    placement_supervisor_assignments: {
      findFirst: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
    };
    placement_log_attestations: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
    };
    placement_log_disputes: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
    };
    placement_log_dispute_resolutions: {
      findFirst: jest.Mock;
      create: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  async function build(grantSource: PlacementGrantSource) {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        TvetPlacementSupervisionController,
        TvetLogbookAttestController,
      ],
      providers: [
        TvetPlacementSupervisionService,
        TvetLogbookAttestService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: PlacementGrantSource, useValue: grantSource },
      ],
    }).compile();
    supervision = module.get(TvetPlacementSupervisionController);
    learnerAttest = module.get(TvetLogbookAttestController);
  }

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    grants = {
      granted: jest
        .fn()
        .mockResolvedValue([
          'placement.supervisor.assign',
          'placement.dispute.adjudicate',
        ]),
    };
    prisma = {
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 'stu-1',
          students: { organization_id: ORG },
        }),
      },
      user_roles: { findFirst: jest.fn().mockResolvedValue({ id: 'role-1' }) },
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
      attachment_logbooks: {
        findFirst: jest.fn().mockResolvedValue(entryRow()),
        count: jest.fn().mockResolvedValue(0),
      },
      placement_supervisor_assignments: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'assign-new' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      placement_log_attestations: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'attest-1' }),
      },
      placement_log_disputes: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'dispute-1' }),
      },
      placement_log_dispute_resolutions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'resolution-1' }),
      },
      // FR-007/FR-008 (feature-92): attestation needs the minimum evidence
      // recorded immutably at start; this plan's started minimum is zero.
      placement_starts: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'start-1', min_evidence_items: 0 }),
      },
      placement_log_evidence: { count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    await build(grants);
  });

  afterEach(() => jest.useRealTimers());

  describe('supervisor of record', () => {
    it('FR-009 refuses the assignment with PLACEMENT.CAPABILITY.UNGRANTED while no grant source exists', async () => {
      await build(new DenyAllPlacementGrantSource());

      await expect(
        supervision.assignSupervisor(
          PLACEMENT,
          ASSIGN_INPUT,
          request(COORDINATOR, ['attachment_coordinator']),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.CAPABILITY.UNGRANTED' });
      expect(
        prisma.placement_supervisor_assignments.create,
      ).not.toHaveBeenCalled();
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('FR-009 appends the first assignment with the school derived from the placement and audits it in the transaction', async () => {
      const res = await supervision.assignSupervisor(
        PLACEMENT,
        ASSIGN_INPUT,
        request(COORDINATOR, ['attachment_coordinator']),
      );

      expect(res).toEqual({ id: 'assign-new' });
      expect(grants.granted).toHaveBeenCalledWith({
        tenantId: TENANT,
        actorId: COORDINATOR,
        organizationId: ORG,
      });
      expect(
        prisma.placement_supervisor_assignments.create,
      ).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          placement_id: PLACEMENT,
          kind: 'staff',
          staff_user_id: SUPERVISOR,
          replaces_id: null,
        }),
      });
      expect(prisma.user_roles.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            user_id: SUPERVISOR,
            tenant_id: TENANT,
          }),
        }),
      );
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          resourceType: 'placement_supervisor_assignment',
        }),
        { tx: prisma },
      );
    });

    it('FR-009 replacing closes the old assignment, appends the new one and never touches prior attestations', async () => {
      prisma.placement_supervisor_assignments.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(assignmentRow());

      await supervision.assignSupervisor(
        PLACEMENT,
        {
          ...ASSIGN_INPUT,
          staff_user_id: REPLACEMENT,
          replaces_assignment_id: ASSIGNMENT,
        },
        request(COORDINATOR, ['attachment_coordinator']),
      );

      expect(
        prisma.placement_supervisor_assignments.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: ASSIGNMENT,
          tenant_id: TENANT,
          placement_id: PLACEMENT,
          valid_to: null,
        },
        data: { valid_to: expect.any(Date) },
      });
      expect(
        prisma.placement_supervisor_assignments.create.mock.calls[0][0].data,
      ).toMatchObject({ staff_user_id: REPLACEMENT, replaces_id: ASSIGNMENT });
      // The attestation table has only read/create mocks: an update or delete would throw.
      expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
    });

    it('FR-009 refuses a replacement of a stale assignment with WORKFLOW.VERSION.STALE and writes nothing', async () => {
      prisma.placement_supervisor_assignments.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(assignmentRow());

      await expect(
        supervision.assignSupervisor(
          PLACEMENT,
          { ...ASSIGN_INPUT, replaces_assignment_id: undefined },
          request(COORDINATOR, ['attachment_coordinator']),
        ),
      ).rejects.toMatchObject({ code: 'WORKFLOW.VERSION.STALE' });
      expect(
        prisma.placement_supervisor_assignments.create,
      ).not.toHaveBeenCalled();
      expect(
        prisma.placement_supervisor_assignments.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-009 returns the stored assignment for the same intent and refuses the same intent with a different supervisor', async () => {
      const stored = assignmentRow({ intent_id: ASSIGN_INPUT.intent_id });
      prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(
        stored,
      );
      const caller = request(COORDINATOR, ['attachment_coordinator']);

      await expect(
        supervision.assignSupervisor(PLACEMENT, ASSIGN_INPUT, caller),
      ).resolves.toBe(stored);
      await expect(
        supervision.assignSupervisor(
          PLACEMENT,
          { ...ASSIGN_INPUT, staff_user_id: REPLACEMENT },
          caller,
        ),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
      expect(
        prisma.placement_supervisor_assignments.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-009 answers a placement in another school with the generic 404 before any grant lookup', async () => {
      prisma.industry_attachments.findFirst.mockResolvedValue(null);

      await expect(
        supervision.assignSupervisor(
          PLACEMENT,
          ASSIGN_INPUT,
          request(COORDINATOR, ['attachment_coordinator']),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(grants.granted).not.toHaveBeenCalled();
      expect(prisma.industry_attachments.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: PLACEMENT,
            tenant_id: TENANT,
          }),
        }),
      );
    });
  });

  describe('supervisor attestation under current authority', () => {
    it('FR-009 records the current staff supervisor attestation with the assignment in its authority snapshot', async () => {
      prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(
        assignmentRow(),
      );

      await supervision.attestAsSupervisor(
        ENTRY,
        ATTEST_INPUT,
        request(SUPERVISOR, ['teacher']),
      );

      expect(prisma.placement_log_attestations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          logbook_id: ENTRY,
          entry_version: 2,
          signer_id: SUPERVISOR,
          kind: 'supervisor',
          signer_authority_snapshot: expect.objectContaining({
            basis: 'current_staff_supervisor_assignment',
            assignment_id: ASSIGNMENT,
          }),
        }),
      });
      expect(audit.logAwait).toHaveBeenCalledTimes(1);
    });

    it('FR-009 stops a replaced supervisor: the old authority gets PLACEMENT.SUPERVISOR.NOT_CURRENT and nothing is written', async () => {
      prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(
        assignmentRow({ id: 'assign-2', staff_user_id: REPLACEMENT }),
      );

      await expect(
        supervision.attestAsSupervisor(
          ENTRY,
          ATTEST_INPUT,
          request(SUPERVISOR, ['teacher']),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.SUPERVISOR.NOT_CURRENT' });
      expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('FR-009 refuses when no assignment is current and when the supervisor of record is an external contact', async () => {
      const caller = request(SUPERVISOR, ['teacher']);
      prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(null);
      await expect(
        supervision.attestAsSupervisor(ENTRY, ATTEST_INPUT, caller),
      ).rejects.toMatchObject({ code: 'PLACEMENT.SUPERVISOR.NOT_CURRENT' });

      prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(
        assignmentRow({
          kind: 'external_contact',
          staff_user_id: null,
          external_contact_name: 'A. Mwangi',
        }),
      );
      await expect(
        supervision.attestAsSupervisor(ENTRY, ATTEST_INPUT, caller),
      ).rejects.toMatchObject({ code: 'PLACEMENT.SUPERVISOR.NOT_CURRENT' });
      expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
    });

    it('FR-009 refuses a stale entry version before writing', async () => {
      prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(
        assignmentRow(),
      );

      await expect(
        supervision.attestAsSupervisor(
          ENTRY,
          { ...ATTEST_INPUT, entry_version: 1 },
          request(SUPERVISOR, ['teacher']),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.ENTRY_VERSION.STALE' });
      expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
    });

    it('FR-009 answers an entry outside the caller school with the generic 404', async () => {
      prisma.attachment_logbooks.findFirst.mockResolvedValue(null);

      await expect(
        supervision.attestAsSupervisor(
          ENTRY,
          ATTEST_INPUT,
          request(SUPERVISOR, ['teacher']),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        prisma.placement_supervisor_assignments.findFirst,
      ).not.toHaveBeenCalled();
    });

    it.each(['suspended', 'terminated'])(
      'FR-009 a %s placement stops supervisor and learner attestations and names the human recovery route',
      async (status) => {
        prisma.attachment_logbooks.findFirst.mockResolvedValue(
          entryRow(status),
        );
        prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(
          assignmentRow(),
        );

        await expect(
          supervision.attestAsSupervisor(
            ENTRY,
            ATTEST_INPUT,
            request(SUPERVISOR, ['teacher']),
          ),
        ).rejects.toMatchObject({
          code: 'PLACEMENT.SITE.SUSPENDED',
          response: {
            details: { recovery: 'emergency_or_transfer_by_human_authority' },
          },
        });
        await expect(
          learnerAttest.attestEntry(
            ENTRY,
            ATTEST_INPUT,
            request(LEARNER, ['student']),
          ),
        ).rejects.toMatchObject({ code: 'PLACEMENT.SITE.SUSPENDED' });
        expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
      },
    );

    it('FR-009 refuses to attest a corrected entry version with PLACEMENT.ENTRY.SUPERSEDED', async () => {
      prisma.attachment_logbooks.count.mockResolvedValue(1);
      prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(
        assignmentRow(),
      );

      await expect(
        supervision.attestAsSupervisor(
          ENTRY,
          ATTEST_INPUT,
          request(SUPERVISOR, ['teacher']),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.ENTRY.SUPERSEDED' });
    });
  });

  describe('disputed entries never approve by timeout', () => {
    const openDispute = {
      id: 'dispute-1',
      raised_by: LEARNER,
      organization_id: ORG,
      entry_version: 2,
      resolutions: [],
    };

    it('FR-009 an open dispute holds the version from both attestations even after a year has elapsed', async () => {
      jest.useFakeTimers({ now: new Date('2026-02-03T00:00:00.000Z') });
      prisma.placement_log_disputes.findMany.mockResolvedValue([openDispute]);
      prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(
        assignmentRow(),
      );
      jest.setSystemTime(new Date('2027-02-03T00:00:00.000Z'));

      await expect(
        supervision.attestAsSupervisor(
          ENTRY,
          ATTEST_INPUT,
          request(SUPERVISOR, ['teacher']),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.ENTRY.DISPUTED' });
      await expect(
        learnerAttest.attestEntry(
          ENTRY,
          ATTEST_INPUT,
          request(LEARNER, ['student']),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.ENTRY.DISPUTED' });
      expect(prisma.placement_log_attestations.create).not.toHaveBeenCalled();
    });

    it('FR-009 the learner raises a dispute on the exact version; the row is audited and a repeat returns the held dispute', async () => {
      const caller = request(LEARNER, ['student']);
      const input = {
        entry_version: 2,
        intent_id: 'intent-dispute-01',
        reason: 'Hours are wrong',
      };

      await expect(
        supervision.raiseDispute(ENTRY, input, caller),
      ).resolves.toEqual({ id: 'dispute-1' });
      expect(prisma.placement_log_disputes.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          logbook_id: ENTRY,
          entry_version: 2,
          raised_by: LEARNER,
          raised_as: 'learner',
        }),
      });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({ resourceType: 'placement_log_dispute' }),
        { tx: prisma },
      );

      prisma.placement_log_disputes.findMany.mockResolvedValue([openDispute]);
      await expect(
        supervision.raiseDispute(
          ENTRY,
          { ...input, intent_id: 'intent-dispute-02' },
          caller,
        ),
      ).resolves.toBe(openDispute);
      expect(prisma.placement_log_disputes.create).toHaveBeenCalledTimes(1);
    });

    it('FR-009 a replaced supervisor and an unrelated staff member cannot dispute; a stale version is refused', async () => {
      prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(
        assignmentRow({ staff_user_id: REPLACEMENT }),
      );
      await expect(
        supervision.raiseDispute(
          ENTRY,
          { entry_version: 2, intent_id: 'intent-dispute-03', reason: 'x' },
          request(SUPERVISOR, ['teacher']),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.SUPERVISOR.NOT_CURRENT' });

      await expect(
        supervision.raiseDispute(
          ENTRY,
          { entry_version: 1, intent_id: 'intent-dispute-04', reason: 'x' },
          request(LEARNER, ['student']),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.ENTRY_VERSION.STALE' });
      expect(prisma.placement_log_disputes.create).not.toHaveBeenCalled();
    });

    it('FR-009 resolution is capability-gated, independent of the raiser and happens once', async () => {
      prisma.placement_log_disputes.findFirst.mockResolvedValue(openDispute);
      const input = {
        intent_id: 'intent-resolve-01',
        outcome: 'dismissed' as const,
        reason: 'Hours verified against the site roster',
      };
      const adjudicator = request('adjudicator-1', ['principal']);

      await build(new DenyAllPlacementGrantSource());
      await expect(
        supervision.resolveDispute(
          '33333333-3333-4333-8333-333333333333',
          input,
          adjudicator,
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.CAPABILITY.UNGRANTED' });

      await build(grants);
      await expect(
        supervision.resolveDispute(
          '33333333-3333-4333-8333-333333333333',
          input,
          request(LEARNER, ['principal']),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });

      await expect(
        supervision.resolveDispute(
          '33333333-3333-4333-8333-333333333333',
          input,
          adjudicator,
        ),
      ).resolves.toEqual({ id: 'resolution-1' });
      expect(
        prisma.placement_log_dispute_resolutions.create,
      ).toHaveBeenCalledTimes(1);

      prisma.placement_log_disputes.findFirst.mockResolvedValue({
        ...openDispute,
        resolutions: [
          { intent_id: 'intent-other', outcome: 'dismissed', reason: 'r' },
        ],
      });
      await expect(
        supervision.resolveDispute(
          '33333333-3333-4333-8333-333333333333',
          input,
          adjudicator,
        ),
      ).rejects.toMatchObject({ code: 'WORKFLOW.VERSION.STALE' });
    });

    it('FR-009 a dismissed dispute releases the hold; an upheld one keeps the version unattestable', async () => {
      prisma.placement_supervisor_assignments.findFirst.mockResolvedValue(
        assignmentRow(),
      );
      prisma.placement_log_disputes.findMany.mockResolvedValue([
        { ...openDispute, resolutions: [{ outcome: 'dismissed' }] },
      ]);
      await expect(
        supervision.attestAsSupervisor(
          ENTRY,
          ATTEST_INPUT,
          request(SUPERVISOR, ['teacher']),
        ),
      ).resolves.toEqual({ id: 'attest-1' });

      prisma.placement_log_disputes.findMany.mockResolvedValue([
        { ...openDispute, resolutions: [{ outcome: 'upheld' }] },
      ]);
      await expect(
        supervision.attestAsSupervisor(
          ENTRY,
          { ...ATTEST_INPUT, intent_id: 'intent-supervisor-attest-02' },
          request(SUPERVISOR, ['teacher']),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.ENTRY.DISPUTED' });
    });
  });

  describe('claim state', () => {
    it('FR-009 an employer outage leaves the claim pending and unverified however much time passes', async () => {
      jest.useFakeTimers({ now: new Date('2026-02-03T00:00:00.000Z') });
      prisma.placement_log_attestations.findMany.mockResolvedValue([
        { kind: 'learner' },
      ]);
      const caller = request(LEARNER, ['student']);

      const first = await supervision.claimState(ENTRY, caller);
      jest.setSystemTime(new Date('2028-02-03T00:00:00.000Z'));
      const later = await supervision.claimState(ENTRY, caller);

      expect(first).toEqual({
        entry_id: ENTRY,
        entry_version: 2,
        claim_state: 'attested_by_learner',
        learner_attested: true,
        supervisor_attested: false,
        open_dispute_id: null,
        supervisor_attestation_pending: true,
      });
      expect(later).toEqual(first);
    });

    it('FR-009 derives disputed, superseded and supervisor-attested states from recorded facts only', async () => {
      const caller = request(LEARNER, ['student']);
      prisma.placement_log_attestations.findMany.mockResolvedValue([
        { kind: 'learner' },
        { kind: 'supervisor' },
      ]);
      await expect(
        supervision.claimState(ENTRY, caller),
      ).resolves.toMatchObject({
        claim_state: 'attested_by_supervisor',
        supervisor_attestation_pending: false,
      });

      prisma.placement_log_disputes.findMany.mockResolvedValue([
        { id: 'dispute-1', resolutions: [] },
      ]);
      await expect(
        supervision.claimState(ENTRY, caller),
      ).resolves.toMatchObject({
        claim_state: 'disputed',
        open_dispute_id: 'dispute-1',
      });

      prisma.attachment_logbooks.count.mockResolvedValue(1);
      await expect(
        supervision.claimState(ENTRY, caller),
      ).resolves.toMatchObject({ claim_state: 'superseded' });
    });

    it('FR-009 a learner reading another learner entry is refused', async () => {
      prisma.students.findFirst.mockResolvedValue(null);

      await expect(
        supervision.claimState(ENTRY, request('other-learner', ['student'])),
      ).rejects.toMatchObject({ status: 403 });
    });
  });
});
