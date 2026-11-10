import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { UniversityResearchEthicsService } from './university-research-ethics.service';
import { UniversityResearchCollectionService } from './university-research-collection.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import {
  RecordCollectionDto,
  RecordEthicsApprovalDto,
  RevokeEthicsApprovalDto,
} from './dto/university-research-ethics.dto';
import { ETHICS_SUBJECT_CLASSES } from './research-ethics-progress.helper';
import {
  collectionDigest,
  transitionDigest,
} from './university-research-ethics.helper';

/**
 * FR-007 / US-77.4 - the ethics scope gate, exercised through
 * UniversityResearchEthicsService (the real write path, with the DTO validation
 * the controller applies). Revocation takes effect before the next collection
 * and a refused collection writes no collection row.
 */
const TENANT = 'tenant-1';
const USER = 'user-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const APPROVAL = '22222222-2222-4222-8222-222222222222';
const COLLECTION = '33333333-3333-4333-8333-333333333333';
const APPROVAL_INTENT = '44444444-4444-4444-8444-444444444444';
const REVOKE_INTENT = '55555555-5555-4555-8555-555555555555';
const COLLECTION_INTENT = '66666666-6666-4666-8666-666666666666';
const OTHER_INTENT = '77777777-7777-4777-8777-777777777777';
const SUSPEND_INTENT = '88888888-8888-4888-8888-888888888888';
const REINSTATE_INTENT = '99999999-9999-4999-8999-999999999999';
const CONTEXT = universityTestContext(TENANT, USER, 'registrar', ORG);

const project = {
  id: PROJECT,
  supervisor_id: 'staff-sup',
  proposal_version: 2,
  student_program_enrollments: {
    student_id: 'student-1',
    program_id: 'program-1',
    programs: { organization_id: ORG },
  },
};

function approvalRow(overrides: Record<string, unknown> = {}) {
  return {
    id: APPROVAL,
    project_id: PROJECT,
    scope: ['people', 'sensitive_data'],
    site_ids: ['site-north'],
    valid_from: new Date('2020-01-01T00:00:00Z'),
    valid_to: null,
    state: 'active',
    state_changed_at: null,
    state_intent_id: null,
    state_intent_digest: null,
    intent_id: APPROVAL_INTENT,
    intent_digest: 'a'.repeat(64),
    ...overrides,
  };
}

function capabilityGrantRow(overrides: Record<string, unknown> = {}) {
  return {
    organization_id: ORG,
    valid_from: new Date('2020-01-01T00:00:00Z'),
    valid_to: null,
    revoked_at: null,
    ...overrides,
  };
}

function dto<T extends object>(cls: new () => T, value: object): T {
  return Object.assign(new cls(), value);
}

describe('FR-007 / US-77.4 ethics scope gate (UniversityResearchEthicsService)', () => {
  let service: UniversityResearchEthicsService;
  let collections: UniversityResearchCollectionService;

  const mockTx = {
    research_ethics_approvals: {
      create: jest.fn(),
      updateMany: jest.fn(),
      findFirstOrThrow: jest.fn(),
    },
    research_collection_events: { create: jest.fn() },
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    research_capability_grants: { findMany: jest.fn() },
    research_ethics_approvals: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
      findFirstOrThrow: jest.fn(),
      create: jest.fn(),
    },
    research_collection_events: { findFirst: jest.fn(), create: jest.fn() },
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchEthicsService,
        UniversityResearchCollectionService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchEthicsService);
    collections = module.get(UniversityResearchCollectionService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([
      capabilityGrantRow(),
    ]);
    mockPrisma.research_ethics_approvals.findFirst.mockResolvedValue(null);
    mockPrisma.research_collection_events.findFirst.mockResolvedValue(null);
    mockPrisma.research_ethics_approvals.findMany.mockResolvedValue([
      approvalRow(),
    ]);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_ethics_approvals.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) =>
        approvalRow({ scope: data.scope, site_ids: data.site_ids }),
    );
    mockTx.research_collection_events.create.mockResolvedValue({
      id: COLLECTION,
    });
  });

  describe('research-ethics-progress.helper:ETHICS_SUBJECT_CLASSES', () => {
    it('refuses a subject class outside the closed vocabulary at the DTO boundary', async () => {
      expect(ETHICS_SUBJECT_CLASSES).toEqual([
        'people',
        'animals',
        'sensitive_data',
        'hazardous_work',
        'external_site',
      ]);
      const errors = await validate(
        dto(RecordEthicsApprovalDto, {
          intent_id: APPROVAL_INTENT,
          scope: ['people', 'space_station'],
          valid_from: '2026-01-01T00:00:00Z',
        }),
      );
      expect(errors.length).toBeGreaterThan(0);
      const accepted = await validate(
        dto(RecordEthicsApprovalDto, {
          intent_id: APPROVAL_INTENT,
          scope: ['animals', 'hazardous_work'],
          valid_from: '2026-01-01T00:00:00Z',
        }),
      );
      expect(accepted).toHaveLength(0);
    });

    it('refuses a collection naming an unknown subject class before any effect', async () => {
      await expect(
        collections.recordCollection(
          CONTEXT,
          PROJECT,
          dto(RecordCollectionDto, {
            intent_id: COLLECTION_INTENT,
            subjects: ['people', 'space_station'],
            site_ids: ['site-north'],
          }),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
      });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(
        mockPrisma.research_collection_events.create,
      ).not.toHaveBeenCalled();
    });

    it('records an approval whose scope uses only the closed vocabulary', async () => {
      const view = await service.recordApproval(
        CONTEXT,
        PROJECT,
        dto(RecordEthicsApprovalDto, {
          intent_id: APPROVAL_INTENT,
          scope: ['people', 'sensitive_data'],
          site_ids: ['site-north'],
          valid_from: '2026-01-01T00:00:00Z',
        }),
      );
      expect(view.scope).toEqual(['people', 'sensitive_data']);
      expect(mockTx.research_ethics_approvals.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: ORG,
            project_id: PROJECT,
            scope: ['people', 'sensitive_data'],
          }),
        }),
      );
    });
  });

  describe('research-ethics-progress.helper:evaluateCollectionWrite', () => {
    it('allows a collection inside the approved subject and site scope and records it with audit', async () => {
      const result = await collections.recordCollection(
        CONTEXT,
        PROJECT,
        dto(RecordCollectionDto, {
          intent_id: COLLECTION_INTENT,
          subjects: ['people'],
          site_ids: ['site-north'],
        }),
      );
      expect(result).toEqual({
        recorded: true,
        replayed: false,
        id: COLLECTION,
      });
      expect(mockTx.research_collection_events.create).toHaveBeenCalledTimes(1);
      expect(mockTx.audit_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'research.collection.recorded',
          }),
        }),
      );
    });

    it('fails a collection before effect after the ethics approval is revoked and exposes the review', async () => {
      // The approval was revoked at an instant before the new collection.
      mockPrisma.research_ethics_approvals.findMany.mockResolvedValue([
        approvalRow({
          state: 'revoked',
          state_changed_at: new Date('2020-06-01T00:00:00Z'),
          state_intent_id: REVOKE_INTENT,
          state_intent_digest: 'b'.repeat(64),
        }),
      ]);
      const failure = await collections
        .recordCollection(
          CONTEXT,
          PROJECT,
          dto(RecordCollectionDto, {
            intent_id: COLLECTION_INTENT,
            subjects: ['people'],
            site_ids: ['site-north'],
          }),
        )
        .catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(DomainException);
      expect(failure).toMatchObject({
        code: ErrorCode.RESEARCH_ETHICS_SCOPE_REVOKED,
        details: { pendingDecision: 'ethics approval', reviewRequired: true },
      });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockTx.research_collection_events.create).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'research.collection.denied',
            changes: { code: 'ETHICS_SCOPE_REVOKED' },
          }),
        }),
      );
    });

    it('refuses a subject outside the approved scope as AUTHORITY_MISSING naming the ethics approval', async () => {
      await expect(
        collections.recordCollection(
          CONTEXT,
          PROJECT,
          dto(RecordCollectionDto, {
            intent_id: COLLECTION_INTENT,
            subjects: ['animals'],
            site_ids: ['site-north'],
          }),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
        details: { pendingDecision: 'ethics approval' },
      });
      expect(mockTx.research_collection_events.create).not.toHaveBeenCalled();
    });

    it('replays a committed collection intent without a second collection row', async () => {
      mockPrisma.research_collection_events.findFirst.mockResolvedValue({
        id: COLLECTION,
        intent_digest: collectionDigest(PROJECT, ['people'], ['site-north']),
      });
      const replay = await collections.recordCollection(
        CONTEXT,
        PROJECT,
        dto(RecordCollectionDto, {
          intent_id: COLLECTION_INTENT,
          subjects: ['people'],
          site_ids: ['site-north'],
        }),
      );
      expect(replay).toEqual({
        recorded: true,
        replayed: true,
        id: COLLECTION,
      });
      expect(mockTx.research_collection_events.create).not.toHaveBeenCalled();
    });
  });

  describe('ethics approval revocation (FR-007 revocation instant)', () => {
    it('revokes an active approval inside the transaction and writes the audit entry', async () => {
      mockPrisma.research_ethics_approvals.findFirst.mockResolvedValue(
        approvalRow(),
      );
      mockTx.research_ethics_approvals.updateMany.mockResolvedValue({
        count: 1,
      });
      mockTx.research_ethics_approvals.findFirstOrThrow.mockResolvedValue(
        approvalRow({
          state: 'revoked',
          state_changed_at: new Date('2026-11-10T12:00:00Z'),
          state_intent_id: REVOKE_INTENT,
        }),
      );
      const view = await service.revokeApproval(
        CONTEXT,
        PROJECT,
        APPROVAL,
        dto(RevokeEthicsApprovalDto, { intent_id: REVOKE_INTENT }),
      );
      expect(view.state).toBe('revoked');
      expect(mockTx.research_ethics_approvals.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: ORG,
            project_id: PROJECT,
            state: { in: ['active', 'suspended'] },
          }),
        }),
      );
      expect(mockTx.audit_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'research.ethics.changed' }),
        }),
      );
    });

    it('refuses a second revocation under a different intent', async () => {
      mockPrisma.research_ethics_approvals.findFirst.mockResolvedValue(
        approvalRow({
          state: 'revoked',
          state_changed_at: new Date('2026-11-10T12:00:00Z'),
          state_intent_id: REVOKE_INTENT,
          state_intent_digest: 'b'.repeat(64),
        }),
      );
      await expect(
        service.revokeApproval(
          CONTEXT,
          PROJECT,
          APPROVAL,
          dto(RevokeEthicsApprovalDto, { intent_id: OTHER_INTENT }),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
      expect(
        mockTx.research_ethics_approvals.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('FR-001 ETHICS_APPROVE capability (deny by default)', () => {
    it('FR-001 denies an ethics approval with no ETHICS_APPROVE grant, before any effect, and audits the denial', async () => {
      mockPrisma.research_capability_grants.findMany.mockResolvedValue([]);
      await expect(
        service.recordApproval(
          CONTEXT,
          PROJECT,
          dto(RecordEthicsApprovalDto, {
            intent_id: APPROVAL_INTENT,
            scope: ['people'],
            valid_from: '2026-01-01T00:00:00Z',
          }),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
        details: { missingCapability: 'research.ethics.approve' },
      });
      expect(
        mockPrisma.research_capability_grants.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            user_id: USER,
            organization_id: ORG,
            capability: 'research.ethics.approve',
          }),
        }),
      );
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'research.authority.denied',
            status: 'denied',
          }),
        }),
      );
    });

    it('FR-001 refuses a revoked, not-yet-effective or other-school grant', async () => {
      const grants = [
        capabilityGrantRow({ revoked_at: new Date('2020-02-01T00:00:00Z') }),
        capabilityGrantRow({ valid_from: new Date('2999-01-01T00:00:00Z') }),
        capabilityGrantRow({ organization_id: 'org-b' }),
      ];
      mockPrisma.research_capability_grants.findMany.mockResolvedValue(grants);
      await expect(
        service.recordApproval(
          CONTEXT,
          PROJECT,
          dto(RecordEthicsApprovalDto, {
            intent_id: APPROVAL_INTENT,
            scope: ['people'],
            valid_from: '2026-01-01T00:00:00Z',
          }),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
      expect(mockTx.research_ethics_approvals.create).not.toHaveBeenCalled();
    });

    it('FR-001 denies a suspension with no ETHICS_APPROVE grant before any state change', async () => {
      mockPrisma.research_capability_grants.findMany.mockResolvedValue([]);
      mockPrisma.research_ethics_approvals.findFirst.mockResolvedValue(
        approvalRow(),
      );
      await expect(
        service.suspendApproval(
          CONTEXT,
          PROJECT,
          APPROVAL,
          dto(RevokeEthicsApprovalDto, { intent_id: SUSPEND_INTENT }),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
      expect(
        mockTx.research_ethics_approvals.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('FR-007 / US-77.4 suspension and reinstatement', () => {
    it('FR-007 suspends an active approval; a collection after the suspension instant is refused before effect', async () => {
      mockPrisma.research_ethics_approvals.findFirst.mockResolvedValue(
        approvalRow(),
      );
      mockTx.research_ethics_approvals.updateMany.mockResolvedValue({
        count: 1,
      });
      mockTx.research_ethics_approvals.findFirstOrThrow.mockResolvedValue(
        approvalRow({
          state: 'suspended',
          state_changed_at: new Date('2020-06-01T00:00:00Z'),
          state_intent_id: SUSPEND_INTENT,
        }),
      );
      const view = await service.suspendApproval(
        CONTEXT,
        PROJECT,
        APPROVAL,
        dto(RevokeEthicsApprovalDto, { intent_id: SUSPEND_INTENT }),
      );
      expect(view.state).toBe('suspended');
      expect(mockTx.research_ethics_approvals.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ state: { in: ['active'] } }),
          data: expect.objectContaining({
            state: 'suspended',
            state_intent_id: SUSPEND_INTENT,
          }),
        }),
      );
      mockPrisma.research_ethics_approvals.findMany.mockResolvedValue([
        approvalRow({
          state: 'suspended',
          state_changed_at: new Date('2020-06-01T00:00:00Z'),
          state_intent_id: SUSPEND_INTENT,
          state_intent_digest: 'c'.repeat(64),
        }),
      ]);
      const failure = await collections
        .recordCollection(
          CONTEXT,
          PROJECT,
          dto(RecordCollectionDto, {
            intent_id: COLLECTION_INTENT,
            subjects: ['people'],
            site_ids: ['site-north'],
          }),
        )
        .catch((error: unknown) => error);
      expect(failure).toMatchObject({
        code: ErrorCode.RESEARCH_ETHICS_SCOPE_REVOKED,
        details: { pendingDecision: 'ethics approval', reviewRequired: true },
      });
      expect(mockTx.research_collection_events.create).not.toHaveBeenCalled();
    });

    it('FR-007 reinstates a suspended approval and restores collection from the reinstatement instant', async () => {
      mockPrisma.research_ethics_approvals.findFirst.mockResolvedValue(
        approvalRow({
          state: 'suspended',
          state_changed_at: new Date('2020-06-01T00:00:00Z'),
          state_intent_id: SUSPEND_INTENT,
          state_intent_digest: 'c'.repeat(64),
        }),
      );
      mockTx.research_ethics_approvals.updateMany.mockResolvedValue({
        count: 1,
      });
      mockTx.research_ethics_approvals.findFirstOrThrow.mockResolvedValue(
        approvalRow({
          state: 'active',
          state_changed_at: new Date('2020-07-01T00:00:00Z'),
          state_intent_id: REINSTATE_INTENT,
        }),
      );
      const view = await service.reinstateApproval(
        CONTEXT,
        PROJECT,
        APPROVAL,
        dto(RevokeEthicsApprovalDto, { intent_id: REINSTATE_INTENT }),
      );
      expect(view.state).toBe('active');
      expect(mockTx.research_ethics_approvals.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ state: { in: ['suspended'] } }),
        }),
      );
      mockPrisma.research_ethics_approvals.findMany.mockResolvedValue([
        approvalRow({
          state: 'active',
          state_changed_at: new Date('2020-07-01T00:00:00Z'),
          state_intent_id: REINSTATE_INTENT,
          state_intent_digest: 'd'.repeat(64),
        }),
      ]);
      const result = await collections.recordCollection(
        CONTEXT,
        PROJECT,
        dto(RecordCollectionDto, {
          intent_id: COLLECTION_INTENT,
          subjects: ['people'],
          site_ids: ['site-north'],
        }),
      );
      expect(result).toEqual({
        recorded: true,
        replayed: false,
        id: COLLECTION,
      });
    });

    it('FR-007 refuses to reinstate a revoked approval (revocation is terminal)', async () => {
      mockPrisma.research_ethics_approvals.findFirst.mockResolvedValue(
        approvalRow({
          state: 'revoked',
          state_changed_at: new Date('2020-06-01T00:00:00Z'),
          state_intent_id: REVOKE_INTENT,
          state_intent_digest: 'b'.repeat(64),
        }),
      );
      await expect(
        service.reinstateApproval(
          CONTEXT,
          PROJECT,
          APPROVAL,
          dto(RevokeEthicsApprovalDto, { intent_id: REINSTATE_INTENT }),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
      expect(
        mockTx.research_ethics_approvals.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-007 replays a committed suspension intent without a second state change', async () => {
      mockPrisma.research_ethics_approvals.findFirst.mockResolvedValue(
        approvalRow({
          state: 'suspended',
          state_changed_at: new Date('2020-06-01T00:00:00Z'),
          state_intent_id: SUSPEND_INTENT,
          state_intent_digest: transitionDigest('suspend', APPROVAL),
        }),
      );
      const view = await service.suspendApproval(
        CONTEXT,
        PROJECT,
        APPROVAL,
        dto(RevokeEthicsApprovalDto, { intent_id: SUSPEND_INTENT }),
      );
      expect(view.state).toBe('suspended');
      expect(
        mockTx.research_ethics_approvals.updateMany,
      ).not.toHaveBeenCalled();
    });
  });
});
