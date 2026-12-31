import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UniversityResearchDraftsService } from './university-research-drafts.service';
import { UniversityResearchGrantsService } from './university-research-grants.service';
import { UniversityResearchDraftAccessService } from './university-research-draft-access.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { draftDigest } from './university-research-drafts.helper';
import { quarantineStateOf } from './research-draft-partition.helper';
import {
  CreateResearchDraftDto,
  CreatePurposeGrantDto,
} from './dto/university-research-drafts.dto';

/**
 * FR-010 (purpose partition) and FR-009 (versioned draft lineage) / US-77.5,
 * exercised through the real drafts and grants services.
 */
describe('FR-010 draft partition and FR-009 lineage (drafts and grants services)', () => {
  let drafts: UniversityResearchDraftsService;
  let grants: UniversityResearchGrantsService;
  let access: UniversityResearchDraftAccessService;

  const TENANT = 'tenant-1';
  const ORG = 'org-a';
  const SUPERVISOR_USER = 'user-sup';
  const SUPERVISOR_STAFF = 'staff-sup';
  const COLLABORATOR = 'user-collab';
  const PROJECT = 'proj-1';
  const DRAFT = '55555555-5555-4555-8555-555555555555';
  const DIGEST = 'a'.repeat(64);
  const OTHER_DIGEST = 'b'.repeat(64);
  const INTENT = '66666666-6666-4666-8666-666666666666';

  const SUPERVISOR_CONTEXT = universityTestContext(
    TENANT,
    SUPERVISOR_USER,
    'lecturer',
    ORG,
  );
  const COLLAB_CONTEXT = universityTestContext(
    TENANT,
    COLLABORATOR,
    'lecturer',
    ORG,
  );

  const project = {
    id: PROJECT,
    supervisor_id: SUPERVISOR_STAFF,
    proposal_version: 1,
    student_program_enrollments: {
      student_id: 'student-1',
      program_id: 'prog-1',
      programs: { organization_id: ORG },
    },
  };

  const draftRow = (over: Record<string, unknown> = {}) => ({
    id: DRAFT,
    project_id: PROJECT,
    organization_id: ORG,
    version: 1,
    parent_version: null,
    content_digest: DIGEST,
    object_ref: 'drafts/obj-1',
    quarantine_state: 'usable',
    classification: 'confidential',
    retention_days: 365,
    intent_digest: 'd',
    intent_id: INTENT,
    ...over,
  });

  const mockTx = {
    research_draft_objects: { updateMany: jest.fn(), create: jest.fn() },
    research_data_grants: { create: jest.fn() },
    research_ethics_approvals: { findMany: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    research_proposal_versions: { findFirst: jest.fn() },
    research_draft_objects: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    research_data_grants: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    research_ethics_approvals: { findMany: jest.fn() },
    research_governance_decisions: { findFirst: jest.fn() },
    research_capability_grants: { findMany: jest.fn() },
    user_roles: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  const grantRows = (purposes: string[]) =>
    purposes.map((purpose) => ({ purpose }));

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchDraftsService,
        UniversityResearchGrantsService,
        UniversityResearchDraftAccessService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    drafts = module.get(UniversityResearchDraftsService);
    grants = module.get(UniversityResearchGrantsService);
    access = module.get(UniversityResearchDraftAccessService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: SUPERVISOR_STAFF });
    mockPrisma.research_draft_objects.findFirst.mockResolvedValue(null);
    mockPrisma.research_data_grants.findMany.mockResolvedValue([]);
    mockPrisma.research_data_grants.findFirst.mockResolvedValue(null);
    // The configured research.grant.issue authority of the issuer (FR-022).
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([
      {
        organization_id: ORG,
        valid_from: new Date(0),
        valid_to: null,
        revoked_at: null,
      },
    ]);
    // FR-024: the grant holder is a member of the tenant in the project's school.
    mockPrisma.user_roles.findFirst.mockResolvedValue({ id: 'role-holder' });
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_draft_objects.updateMany.mockResolvedValue({ count: 1 });
    mockTx.research_ethics_approvals.findMany.mockResolvedValue([
      activeApproval(),
    ]);
    mockTx.research_data_grants.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'g-1',
        ...data,
      }),
    );
    mockPrisma.research_draft_objects.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: DRAFT,
        quarantine_state: 'pending_scan',
        ...data,
      }),
    );
    mockTx.research_draft_objects.create.mockImplementation(
      (args: { data: Record<string, unknown> }) =>
        mockPrisma.research_draft_objects.create(args),
    );
  });

  afterEach(() => jest.clearAllMocks());

  const registerDto = (
    over: Partial<CreateResearchDraftDto> = {},
  ): CreateResearchDraftDto => ({
    intent_id: INTENT,
    base_version: null,
    content_digest: DIGEST,
    object_ref: 'drafts/obj-1',
    classification: 'confidential',
    retention_days: 365,
    subjects: ['people'],
    site_ids: ['site-north'],
    ...over,
  });

  /** An approval in force for the whole test run, covering people at site-north. */
  const activeApproval = (over: Record<string, unknown> = {}) => ({
    id: 'approval-1',
    project_id: PROJECT,
    scope: ['people', 'sensitive_data'],
    site_ids: ['site-north'],
    valid_from: new Date('2020-01-01T00:00:00Z'),
    valid_to: null,
    state: 'active',
    state_changed_at: null,
    ...over,
  });

  it('US-77.4 suspended or revoked approval refuses the write and audits the denial', async () => {
    const instant = new Date('2020-06-01T00:00:00Z');
    for (const state of ['suspended', 'revoked']) {
      jest.clearAllMocks();
      mockPrisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => unknown) => fn(mockTx),
      );
      mockTx.research_ethics_approvals.findMany.mockResolvedValue([
        activeApproval({ state, state_changed_at: instant }),
      ]);
      await expect(
        drafts.createDraft(SUPERVISOR_CONTEXT, PROJECT, registerDto()),
      ).rejects.toMatchObject({
        code: ErrorCode.RESEARCH_ETHICS_SCOPE_REVOKED,
      });
      expect(mockPrisma.research_draft_objects.create).not.toHaveBeenCalled();
      expect(mockTx.research_draft_objects.create).not.toHaveBeenCalled();
      expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'research.collection.denied',
          status: 'denied',
          changes: { code: 'ETHICS_SCOPE_REVOKED' },
        }),
      });
    }
  });

  it('US-77.4 a reinstated approval (back to active) admits the write again', async () => {
    const instant = new Date('2020-06-01T00:00:00Z');
    mockTx.research_ethics_approvals.findMany.mockResolvedValue([
      activeApproval({ state: 'suspended', state_changed_at: instant }),
    ]);
    await expect(
      drafts.createDraft(SUPERVISOR_CONTEXT, PROJECT, registerDto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_ETHICS_SCOPE_REVOKED });
    mockTx.research_ethics_approvals.findMany.mockResolvedValue([
      activeApproval({
        state: 'active',
        state_changed_at: new Date('2020-07-01T00:00:00Z'),
      }),
    ]);
    const view = await drafts.createDraft(
      SUPERVISOR_CONTEXT,
      PROJECT,
      registerDto(),
    );
    expect(view.version).toBe(1);
  });

  it('US-77.4 a write with no approval covering its subjects is refused as AUTHORITY_MISSING', async () => {
    mockTx.research_ethics_approvals.findMany.mockResolvedValue([]);
    await expect(
      drafts.createDraft(SUPERVISOR_CONTEXT, PROJECT, registerDto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
    expect(mockTx.research_draft_objects.create).not.toHaveBeenCalled();
  });

  it('US-77.4 a write covered by an active approval is recorded', async () => {
    mockTx.research_ethics_approvals.findMany.mockResolvedValue([
      activeApproval(),
    ]);
    const view = await drafts.createDraft(
      SUPERVISOR_CONTEXT,
      PROJECT,
      registerDto(),
    );
    expect(view.version).toBe(1);
    expect(mockTx.research_draft_objects.create).toHaveBeenCalledTimes(1);
  });

  it('FR-010 a draft_access grant never opens participant data (purpose partition, SC-006)', async () => {
    mockPrisma.research_data_grants.findMany.mockResolvedValue(
      grantRows(['draft_access']),
    );
    await expect(
      grants.participantDataAccess(COLLAB_CONTEXT, PROJECT),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
  });

  it('FR-010 a participant_data grant opens participant data access and no draft capability', async () => {
    mockPrisma.research_data_grants.findMany.mockResolvedValue(
      grantRows(['participant_data']),
    );
    await expect(
      grants.participantDataAccess(COLLAB_CONTEXT, PROJECT),
    ).resolves.toMatchObject({
      purpose: 'participant_data',
      access: 'granted',
    });
    mockPrisma.research_draft_objects.findFirst.mockResolvedValue(draftRow());
    await expect(
      access.capability(COLLAB_CONTEXT, PROJECT, DRAFT, 600),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
  });

  it('FR-010 creates one grant per holder, project and purpose and never a second live grant', async () => {
    mockPrisma.research_data_grants.findFirst
      .mockResolvedValueOnce(null) // intent lookup
      .mockResolvedValueOnce({ id: 'g-existing' }); // live grant for holder and purpose
    const dto: CreatePurposeGrantDto = {
      intent_id: '77777777-7777-4777-8777-777777777777',
      holder_user_id: COLLABORATOR,
      purpose: 'draft_access',
      valid_to: new Date(Date.now() + 86_400_000).toISOString(),
    };
    const existing = await grants.createGrant(SUPERVISOR_CONTEXT, PROJECT, dto);
    expect(existing).toMatchObject({ id: 'g-existing' });
    expect(mockTx.research_data_grants.create).not.toHaveBeenCalled();
  });

  it('FR-009 a capability is refused while the draft is awaiting its scan (DRAFT_NOT_USABLE)', async () => {
    mockPrisma.research_data_grants.findMany.mockResolvedValue(
      grantRows(['draft_access']),
    );
    mockPrisma.research_draft_objects.findFirst.mockResolvedValue(
      draftRow({ quarantine_state: 'pending_scan' }),
    );
    await expect(
      access.capability(COLLAB_CONTEXT, PROJECT, DRAFT, 600),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_DRAFT_NOT_USABLE });
  });

  it('FR-010 a stored quarantine state outside the closed vocabulary fails closed: no capability', async () => {
    mockPrisma.research_data_grants.findMany.mockResolvedValue(
      grantRows(['draft_access']),
    );
    mockPrisma.research_draft_objects.findFirst.mockResolvedValue(
      draftRow({ quarantine_state: 'USABLE' }),
    );
    await expect(
      access.capability(COLLAB_CONTEXT, PROJECT, DRAFT, 600),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_DRAFT_NOT_USABLE });
    expect(quarantineStateOf('USABLE')).toBe('quarantined');
    expect(quarantineStateOf('usable')).toBe('usable');
  });

  it('FR-009 a usable draft yields an exact capability that expires after the required ttl', async () => {
    mockPrisma.research_data_grants.findMany.mockResolvedValue(
      grantRows(['draft_access']),
    );
    mockPrisma.research_draft_objects.findFirst.mockResolvedValue(draftRow());
    const before = Date.now();
    const cap = await access.capability(COLLAB_CONTEXT, PROJECT, DRAFT, 600);
    expect(cap).toMatchObject({
      objectId: DRAFT,
      version: 1,
      contentDigest: DIGEST,
      purpose: 'draft_access',
    });
    expect(cap.expiresAt).toBeGreaterThanOrEqual(before + 600_000);
    expect(JSON.stringify(cap)).not.toContain('drafts/obj-1');
  });

  it('FR-009 only the assigned supervisor may register a draft (relationship check)', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-other' });
    await expect(
      drafts.createDraft(SUPERVISOR_CONTEXT, PROJECT, registerDto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
    expect(mockPrisma.research_draft_objects.create).not.toHaveBeenCalled();
  });

  it('FR-009 a revision must extend the current latest version; a stale base is a version conflict and nothing is written', async () => {
    mockPrisma.research_draft_objects.findFirst
      .mockResolvedValueOnce(null) // intent
      .mockResolvedValueOnce(null) // same bytes
      .mockResolvedValueOnce(draftRow({ version: 3 })); // latest
    await expect(
      drafts.createDraft(
        SUPERVISOR_CONTEXT,
        PROJECT,
        registerDto({ base_version: 2, content_digest: OTHER_DIGEST }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_VERSION_CONFLICT });
    expect(mockPrisma.research_draft_objects.create).not.toHaveBeenCalled();
  });

  it('FR-009 identical bytes return the existing draft and create no new version', async () => {
    mockPrisma.research_draft_objects.findFirst
      .mockResolvedValueOnce(null) // intent
      .mockResolvedValueOnce(draftRow({ version: 2 })); // same bytes
    const view = await drafts.createDraft(
      SUPERVISOR_CONTEXT,
      PROJECT,
      registerDto(),
    );
    expect(view.version).toBe(2);
    expect(mockPrisma.research_draft_objects.create).not.toHaveBeenCalled();
  });

  it('FR-009 a new revision extends the lineage and keeps the classification and retention it was filed with', async () => {
    mockPrisma.research_draft_objects.findFirst
      .mockResolvedValueOnce(null) // intent
      .mockResolvedValueOnce(null) // same bytes
      .mockResolvedValueOnce(draftRow({ version: 1 })); // latest
    await drafts.createDraft(
      SUPERVISOR_CONTEXT,
      PROJECT,
      registerDto({ base_version: 1, content_digest: OTHER_DIGEST }),
    );
    const data = mockPrisma.research_draft_objects.create.mock.calls[0][0].data;
    expect(data.version).toBe(2);
    expect(data.parent_version).toBe(1);
    expect(data.classification).toBe('confidential');
    expect(data.retention_days).toBe(365);
    expect(data.quarantine_state).toBeUndefined();
  });

  it('FR-009 a draft cannot be registered without classification or retention (DTO, no default)', () => {
    const missing = plainToInstance(CreateResearchDraftDto, {
      intent_id: INTENT,
      content_digest: DIGEST,
      object_ref: 'drafts/obj-1',
    });
    expect(validateSync(missing).length).toBeGreaterThan(0);
    const badDigest = plainToInstance(CreateResearchDraftDto, {
      ...registerDto(),
      content_digest: 'not-a-digest',
    });
    expect(validateSync(badDigest).length).toBeGreaterThan(0);
  });

  it('FR-009 the same intent with different bytes is an intent conflict', async () => {
    mockPrisma.research_draft_objects.findFirst.mockResolvedValueOnce(
      draftRow({ intent_digest: 'not-the-same' }),
    );
    await expect(
      drafts.createDraft(SUPERVISOR_CONTEXT, PROJECT, registerDto()),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
  });

  it('FR-009 a replay of the same intent returns the committed draft', async () => {
    const digest = draftDigest(PROJECT, registerDto());
    mockPrisma.research_draft_objects.findFirst.mockResolvedValueOnce(
      draftRow({ intent_digest: digest }),
    );
    const view = await drafts.createDraft(
      SUPERVISOR_CONTEXT,
      PROJECT,
      registerDto(),
    );
    expect(view.id).toBe(DRAFT);
    expect(mockPrisma.research_draft_objects.create).not.toHaveBeenCalled();
  });

  it('FR-009 a scan outcome is recorded once; the same outcome replayed is a no-op, a different one conflicts', async () => {
    mockPrisma.research_draft_objects.findFirst.mockResolvedValue(
      draftRow({ quarantine_state: 'pending_scan' }),
    );
    const scanned = await access.recordScan(
      SUPERVISOR_CONTEXT,
      PROJECT,
      DRAFT,
      {
        state: 'usable',
      },
    );
    expect(scanned.quarantine_state).toBe('usable');
    expect(mockTx.research_draft_objects.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ quarantine_state: 'pending_scan' }),
      }),
    );

    mockPrisma.research_draft_objects.findFirst.mockResolvedValue(
      draftRow({ quarantine_state: 'usable' }),
    );
    await expect(
      access.recordScan(SUPERVISOR_CONTEXT, PROJECT, DRAFT, {
        state: 'usable',
      }),
    ).resolves.toMatchObject({ quarantine_state: 'usable' });
    await expect(
      access.recordScan(SUPERVISOR_CONTEXT, PROJECT, DRAFT, {
        state: 'rejected',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
  });

  it('FR-009 a draft is read only inside the caller tenant and school', async () => {
    mockPrisma.research_draft_objects.findFirst.mockResolvedValue(draftRow());
    mockPrisma.research_data_grants.findMany.mockResolvedValue(
      grantRows(['draft_access']),
    );
    await access.capability(COLLAB_CONTEXT, PROJECT, DRAFT, 60);
    const where =
      mockPrisma.research_draft_objects.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: DRAFT,
      tenant_id: TENANT,
      organization_id: ORG,
      project_id: PROJECT,
    });
  });

  describe('research-draft-partition.helper:isDraftQuarantineState', () => {
    it('admits a draft capability only for the usable state; every other vocabulary state refuses', async () => {
      mockPrisma.research_data_grants.findMany.mockResolvedValue(
        grantRows(['draft_access']),
      );
      for (const state of ['pending_scan', 'quarantined', 'rejected']) {
        mockPrisma.research_draft_objects.findFirst.mockResolvedValueOnce(
          draftRow({ quarantine_state: state }),
        );
        await expect(
          access.capability(COLLAB_CONTEXT, PROJECT, DRAFT, 600),
        ).rejects.toMatchObject({
          code: ErrorCode.RESEARCH_DRAFT_NOT_USABLE,
        });
      }
      mockPrisma.research_draft_objects.findFirst.mockResolvedValueOnce(
        draftRow({ quarantine_state: 'usable' }),
      );
      await expect(
        access.capability(COLLAB_CONTEXT, PROJECT, DRAFT, 600),
      ).resolves.toMatchObject({ purpose: 'draft_access' });
    });

    it('maps only a closed-vocabulary value through unchanged; anything else is quarantined', async () => {
      expect(quarantineStateOf('rejected')).toBe('rejected');
      expect(quarantineStateOf('USABLE')).toBe('quarantined');
      mockPrisma.research_data_grants.findMany.mockResolvedValue(
        grantRows(['draft_access']),
      );
      mockPrisma.research_draft_objects.findFirst.mockResolvedValueOnce(
        draftRow({ quarantine_state: 'USABLE' }),
      );
      await expect(
        access.capability(COLLAB_CONTEXT, PROJECT, DRAFT, 600),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_DRAFT_NOT_USABLE });
    });
  });
});
