import { academicProgramme } from './academic-programme.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
// BPB-RESEARCH-SUPERVISION row proof - one executable test per spec row
// FR-016..FR-023 (BP-BLUEPRINT-0604-001 .. 0609-001, 0595-001, 0600-001).
// Each `it` title carries the requirement id and the row label and drives the
// real policy helper or service the university module uses; only the database
// and provider boundaries are replaced.
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import {
  containsPublicationClaim,
  evaluatePublicationRecord,
  evaluateResearchResult,
  projectAwardFromResearch,
} from './research-result-publication.helper';
import {
  evaluateSupervisionAssignment,
  type SupervisionRule,
  type SupervisorFacts,
} from './research-supervision-eligibility.helper';
import { UniversityResearchSupervisorService } from './university-research-supervisor.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { UniversityResearchReminderService } from './university-research-reminders.service';
import {
  RESEARCH_REMINDER_PROVIDER,
  type ResearchReminderProvider,
} from './research-reminder-provider';
import { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import type { CreateReminderDto } from './dto/university-research-reminders.dto';
import {
  academicFindingFor,
  evaluateReminderDispatch,
  recordReminderDelivery,
} from './research-reminders.helper';
import {
  CAPSTONE_AUTHORITIES,
  capstoneAwardContribution,
  capstoneProgression,
  evaluateCapstoneActivity,
  type CapstoneRule,
} from './research-capstone.helper';
import {
  evaluateResearchAccess,
  type ResearchActorScope,
  type ResearchResourceScope,
} from './research-access.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import {
  compareToSchoolDeadline,
  evaluateSchoolInterval,
} from './research-school-time.helper';

// FR-038: the session's live second factor, proven for these unit cases.
jest.mock('../auth/mfa-session-proof.helper', () => ({
  loadSessionAssurance: jest.fn(() => Promise.resolve({ elevation: {} })),
}));

const TENANT = 'tenant-1';
const ORG = 'org-a';
const reasons = [{ text: 'Meets the examined standard', sourceRef: 'rpt-1' }];

describe('research supervision row proof FR-016..FR-023', () => {
  it('BP-BLUEPRINT-0604-001 FR-016: only the current board issues an immutable source-bound result and board approval alone never graduates', () => {
    const base = {
      issuerIsCurrentBoard: true,
      boardAuthorityActive: true,
      decisionRecorded: true,
      outcomeLabel: 'pass',
      reasons,
    };
    expect(evaluateResearchResult([], base)).toEqual({
      ok: true,
      version: 1,
      mutatesPrior: false,
    });
    // A correction is a superseding version, never an edit of the prior one.
    const prior = [
      { version: 1, outcomeLabel: 'pass', reasons, issuedBy: 'board-1' },
    ];
    expect(evaluateResearchResult(prior, base)).toMatchObject({
      ok: true,
      version: 2,
      mutatesPrior: false,
    });
    expect(
      evaluateResearchResult([], { ...base, issuerIsCurrentBoard: false }),
    ).toMatchObject({ ok: false });
    expect(
      evaluateResearchResult([], { ...base, boardAuthorityActive: false }),
    ).toMatchObject({ ok: false });
    expect(
      evaluateResearchResult([], { ...base, decisionRecorded: false }),
    ).toMatchObject({ ok: false });
    // Every reason must cite its source.
    expect(
      evaluateResearchResult([], {
        ...base,
        reasons: [{ text: 'Good', sourceRef: ' ' }],
      }),
    ).toMatchObject({ ok: false });
    expect(evaluateResearchResult([], { ...base, reasons: [] })).toMatchObject({
      ok: false,
    });
    // Graduation consumes the result only where the programme rule says so.
    expect(projectAwardFromResearch(null, true).awardGranted).toBe(false);
    expect(
      projectAwardFromResearch({ consumesResearchResult: null }, true),
    ).toEqual({ awardGranted: false, reason: 'rule_not_configured' });
    expect(
      projectAwardFromResearch({ consumesResearchResult: false }, true),
    ).toEqual({ awardGranted: false, reason: 'rule_does_not_consume' });
    expect(
      projectAwardFromResearch({ consumesResearchResult: true }, false),
    ).toEqual({ awardGranted: false, reason: 'prerequisites_incomplete' });
    expect(
      projectAwardFromResearch({ consumesResearchResult: true }, true),
    ).toEqual({
      awardGranted: true,
      reason: 'consumed_and_prerequisites_complete',
    });
  });

  it('BP-BLUEPRINT-0605-001 FR-017: a publication record defaults to unverified, makes no BrightPath claim and needs its own disclosure grant', () => {
    const input = {
      identifier: { kind: 'doi' as const, value: '10.1234/abc.5' },
      contributorRoles: ['author', 'supervisor'],
      venue: 'Journal of Tests',
      verifiedSource: null,
      disclosureGrant: null,
    };
    const unverified = evaluatePublicationRecord(input);
    expect(unverified).toEqual({
      ok: true,
      provenance: 'UNVERIFIED',
      label: 'Author-asserted; not verified by BrightPath',
      publicDisclosureAllowed: false,
    });
    // The label itself must not be a BrightPath claim; a real claim is detected.
    expect(
      containsPublicationClaim('Author-asserted; not verified by BrightPath'),
    ).toBe(false);
    expect(containsPublicationClaim('Published by BrightPath')).toBe(true);
    expect(containsPublicationClaim('Validated by BrightPath')).toBe(true);
    // A blank verified source stays unverified.
    expect(
      evaluatePublicationRecord({ ...input, verifiedSource: '  ' }),
    ).toMatchObject({ provenance: 'UNVERIFIED' });
    expect(
      evaluatePublicationRecord({ ...input, verifiedSource: 'Crossref' }),
    ).toMatchObject({
      provenance: 'VERIFIED_BY_CONFIGURED_SOURCE',
      label: 'Verified by Crossref',
      publicDisclosureAllowed: false,
    });
    // Public disclosure activates only with its own active purpose grant.
    expect(
      evaluatePublicationRecord({
        ...input,
        disclosureGrant: { purpose: 'public_disclosure', active: true },
      }),
    ).toMatchObject({ publicDisclosureAllowed: true });
    expect(
      evaluatePublicationRecord({
        ...input,
        disclosureGrant: { purpose: 'public_disclosure', active: false },
      }),
    ).toMatchObject({ publicDisclosureAllowed: false });
    expect(
      evaluatePublicationRecord({
        ...input,
        identifier: { kind: 'doi', value: 'not-a-doi' },
      }),
    ).toEqual({ ok: false, code: 'IDENTIFIER_INVALID' });
  });

  describe('FR-018 supervisor composition and capacity', () => {
    const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const PROGRAMME = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const SUPERVISOR = '33333333-3333-4333-8333-333333333333';
    const PROJECT = '11111111-1111-4111-8111-111111111111';
    const NOW = Date.parse('2026-11-20T09:00:00Z');
    const rule: SupervisionRule = {
      version: '3',
      programmeId: PROGRAMME,
      validFrom: Date.parse('2020-01-01T00:00:00Z'),
      validTo: null,
      requiredQualifications: ['phd'],
      capacity: 1,
      requiresProposalReview: false,
      coSupervisorAllowed: false,
    };
    const facts: SupervisorFacts = {
      supervisorId: SUPERVISOR,
      qualifications: [
        {
          code: 'phd',
          validFrom: Date.parse('2019-01-01T00:00:00Z'),
          validTo: null,
        },
      ],
      declaredConflictPersonIds: [],
      currentLoad: 0,
    };
    const request = {
      studentId: STUDENT,
      now: NOW,
      proposalReviewed: true,
      role: 'supervisor' as const,
    };

    it('BP-BLUEPRINT-0606-001 FR-018: composition, qualification, conflict and capacity come from a versioned rule with no default, and a race at capacity admits one', async () => {
      // No default capacity: an undecided rule refuses.
      expect(evaluateSupervisionAssignment(null, facts, request)).toMatchObject(
        {
          ok: false,
          code: 'RULE_NOT_CONFIGURED',
        },
      );
      expect(
        evaluateSupervisionAssignment(
          { ...rule, capacity: null },
          facts,
          request,
        ),
      ).toMatchObject({ ok: false, code: 'RULE_NOT_CONFIGURED' });
      // Co-supervisor composition is a rule decision.
      expect(
        evaluateSupervisionAssignment(rule, facts, {
          ...request,
          role: 'co_supervisor',
        }),
      ).toMatchObject({ ok: false, code: 'SUPERVISOR_NOT_ELIGIBLE' });
      expect(
        evaluateSupervisionAssignment(
          { ...rule, coSupervisorAllowed: true },
          facts,
          {
            ...request,
            role: 'co_supervisor',
          },
        ),
      ).toMatchObject({ ok: true });
      // Qualification must be current.
      expect(
        evaluateSupervisionAssignment(
          rule,
          {
            ...facts,
            qualifications: [
              { code: 'phd', validFrom: 0, validTo: NOW - 1000 },
            ],
          },
          request,
        ),
      ).toMatchObject({ ok: false, code: 'SUPERVISOR_NOT_ELIGIBLE' });
      // A conflict is never ignored and needs a continuity plan / appeal.
      expect(
        evaluateSupervisionAssignment(
          rule,
          { ...facts, declaredConflictPersonIds: [STUDENT] },
          request,
        ),
      ).toMatchObject({
        ok: false,
        code: 'CONFLICT_OF_INTEREST',
        continuityRequired: true,
      });
      expect(
        evaluateSupervisionAssignment(
          rule,
          { ...facts, currentLoad: 1 },
          request,
        ),
      ).toMatchObject({ ok: false, code: 'CAPACITY_EXCEEDED' });

      // Atomic capacity check through the real service: two concurrent
      // assignments for capacity 1. The transaction mock serialises callbacks
      // as the FOR UPDATE row lock does; the committed count is read after.
      const assignments: Record<string, unknown>[] = [];
      const lockSql: string[] = [];
      let chain: Promise<unknown> = Promise.resolve();
      const tx = {
        $queryRaw: jest.fn(async (strings: TemplateStringsArray) => {
          lockSql.push(strings.join('?'));
          return [
            {
              id: SUPERVISOR,
              proposal_version: 2,
              academic_program_id: PROGRAMME,
              student_id: STUDENT,
            },
          ];
        }),
        staff: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: SUPERVISOR, user_id: 'user-supervisor' }),
          findMany: jest.fn().mockResolvedValue([]),
        },
        research_policy_events: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'publication',
            transition: 'publish',
            valid_to: null,
          }),
        },
        supervision_rules: {
          findFirst: jest.fn().mockResolvedValue({
            version: 3,
            qualifications: ['phd'],
            capacity: 1,
            co_supervisor_allowed: false,
            requires_proposal_review: false,
            valid_from: new Date('2020-01-01T00:00:00Z'),
            valid_to: null,
          }),
        },
        staff_research_qualifications: {
          findMany: jest.fn().mockResolvedValue([
            {
              code: 'phd',
              valid_from: new Date('2019-01-01T00:00:00Z'),
              valid_to: null,
            },
          ]),
        },
        supervisor_conflict_declarations: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        supervisor_assignments: {
          count: jest.fn(async () => assignments.length),
          findFirst: jest.fn().mockResolvedValue(null),
          findMany: jest.fn().mockResolvedValue([]),
          create: jest.fn(
            async ({ data }: { data: Record<string, unknown> }) => {
              const row = {
                id: `row-${assignments.length + 1}`,
                created_at: new Date(),
                ...data,
              };
              assignments.push(row);
              return row;
            },
          ),
        },
        research_proposal_versions: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
        examiner_appointments: { findMany: jest.fn().mockResolvedValue([]) },
        students: { findFirst: jest.fn().mockResolvedValue(null) },
        $executeRaw: jest.fn(),
        ...auditFactsFake(),
        audit_logs: { create: jest.fn() },
      };
      const prisma = {
        research_projects: {
          findFirst: jest.fn().mockResolvedValue({
            id: PROJECT,
            supervisor_id: 'staff-old',
            proposal_version: 2,
            academic_programs: academicProgramme(PROGRAMME, TENANT, ORG),
            student_program_enrollments: {
              student_id: STUDENT,
              program_id: PROGRAMME,
              programs: { organization_id: ORG },
            },
          }),
        },
        research_governance_decisions: { findFirst: jest.fn() },
        research_capability_grants: {
          findMany: jest.fn().mockResolvedValue([
            {
              organization_id: ORG,
              valid_from: new Date('2020-01-01T00:00:00Z'),
              valid_to: null,
              revoked_at: null,
            },
          ]),
        },
        supervisor_assignments: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
        ...auditFactsFake(),
        audit_logs: { create: jest.fn() },
        $transaction: jest.fn((fn: (t: unknown) => Promise<unknown>) => {
          const run = chain.then(() => fn({ ...prisma, ...tx }));
          chain = run.catch(() => undefined);
          return run;
        }),
      };
      const module = await Test.createTestingModule({
        providers: [
          UniversityResearchSupervisorService,
          UniversityResearchCapabilityService,
          { provide: PrismaService, useValue: prisma },
        ],
      }).compile();
      const service = module.get(UniversityResearchSupervisorService);
      const context = universityTestContext(TENANT, 'user-1', 'registrar', ORG);
      const dto = (intent: string) =>
        Object.assign(new AssignSupervisorDto(), {
          intent_id: intent,
          supervisor_id: SUPERVISOR,
          role: 'supervisor',
          proposal_version: 2,
          reason: 'Qualified and within capacity',
        });
      const results = await Promise.allSettled([
        service.assign(
          context,
          PROJECT,
          dto('44444444-4444-4444-8444-444444444444'),
        ),
        service.assign(
          context,
          PROJECT,
          dto('55555555-5555-4555-8555-555555555555'),
        ),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const rejected = results.filter(
        (r): r is PromiseRejectedResult => r.status === 'rejected',
      );
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason).toMatchObject({
        code: ErrorCode.RESEARCH_CAPACITY_EXCEEDED,
      });
      expect(assignments).toHaveLength(1);
      expect(lockSql).toHaveLength(2);
      expect(lockSql[0]).toContain('FOR UPDATE');
    });
  });

  describe('FR-019 reminders', () => {
    const PROJECT = 'proj-1';
    const SUPERVISOR = 'staff-sup';
    const RECIPIENT = '44444444-4444-4444-8444-444444444444';
    const dto: CreateReminderDto = {
      intent_id: '55555555-5555-4555-8555-555555555555',
      due_work: 'thesis_submission',
      recipient_user_id: RECIPIENT,
    };
    const rule = {
      id: 'rule-1',
      tenant_id: TENANT,
      organization_id: ORG,
      programme_id: 'prog-1',
      due_work: 'thesis_submission',
      version: 3,
      lead_days: 14,
    };

    async function build(consent: unknown, send: 'delivered' | 'failed') {
      const tx = {
        research_reminders: {
          create: jest.fn(
            async ({ data }: { data: Record<string, unknown> }) => ({
              id: 'reminder-1',
              ...data,
            }),
          ),
          update: jest.fn(
            async ({ data }: { data: Record<string, unknown> }) => ({
              id: 'reminder-1',
              ...data,
            }),
          ),
        },
        research_progress_records: { create: jest.fn() },
        ...auditFactsFake(),
        audit_logs: { create: jest.fn() },
      };
      const prisma = {
        research_projects: {
          findFirst: jest.fn().mockResolvedValue({
            id: PROJECT,
            supervisor_id: SUPERVISOR,
            proposal_version: 1,
            academic_programs: academicProgramme('prog-1', TENANT, ORG),
            student_program_enrollments: {
              student_id: 's-1',
              program_id: 'prog-1',
              programs: { organization_id: ORG },
            },
          }),
        },
        staff: { findFirst: jest.fn().mockResolvedValue({ id: SUPERVISOR }) },
        research_reminder_rules: {
          findFirst: jest.fn().mockResolvedValue(rule),
        },
        research_reminder_consents: {
          findFirst: jest.fn().mockResolvedValue(consent),
        },
        research_reminders: { findFirst: jest.fn().mockResolvedValue(null) },
        ...auditFactsFake(),
        audit_logs: { create: jest.fn() },
        $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
      };
      const provider = { send: jest.fn().mockResolvedValue(send) };
      const module = await Test.createTestingModule({
        providers: [
          UniversityResearchReminderService,
          { provide: PrismaService, useValue: prisma },
          {
            provide: RESEARCH_REMINDER_PROVIDER,
            useValue: provider as ResearchReminderProvider,
          },
        ],
      }).compile();
      return {
        service: module.get(UniversityResearchReminderService),
        tx,
        provider,
      };
    }
    const context = universityTestContext(TENANT, 'user-1', 'hod', ORG);

    it('BP-BLUEPRINT-0607-001 FR-019: reminders need the exact rule and consented purpose, and a provider failure is only a delivery failure', async () => {
      // Pure dispatch verdicts: rule, consent and purpose.
      const recipient = {
        recipientId: RECIPIENT,
        consentActive: true,
        consentPurpose: 'reminder' as const,
      };
      const helperRule = {
        ruleId: 'r',
        version: '3',
        dueWork: 'thesis_submission' as const,
        leadDays: 14,
      };
      expect(evaluateReminderDispatch(helperRule, recipient)).toEqual({
        dispatch: true,
        ruleVersion: '3',
      });
      expect(evaluateReminderDispatch(null, recipient)).toMatchObject({
        code: 'RULE_NOT_CONFIGURED',
      });
      expect(
        evaluateReminderDispatch({ ...helperRule, leadDays: null }, recipient),
      ).toMatchObject({ code: 'RULE_NOT_CONFIGURED' });
      expect(
        evaluateReminderDispatch(helperRule, {
          ...recipient,
          consentActive: false,
        }),
      ).toMatchObject({ code: 'CONSENT_REQUIRED' });
      expect(
        evaluateReminderDispatch(helperRule, {
          ...recipient,
          consentPurpose: 'other',
        }),
      ).toMatchObject({ code: 'PURPOSE_MISMATCH' });
      expect(recordReminderDelivery('failed')).toBe('delivery_failed');
      expect(academicFindingFor('delivery_failed')).toBeNull();

      // Changed consent denies dispatch before any provider call or write.
      const revoked = await build(
        { recipient_user_id: RECIPIENT, purpose: 'reminder', active: false },
        'delivered',
      );
      await expect(
        revoked.service.dispatch(context, PROJECT, dto),
      ).rejects.toBeDefined();
      expect(revoked.provider.send).not.toHaveBeenCalled();
      expect(revoked.tx.research_reminders.create).not.toHaveBeenCalled();
      // Wrong purpose denies dispatch too.
      const wrong = await build(
        { recipient_user_id: RECIPIENT, purpose: 'other', active: true },
        'delivered',
      );
      await expect(
        wrong.service.dispatch(context, PROJECT, dto),
      ).rejects.toBeDefined();
      expect(wrong.provider.send).not.toHaveBeenCalled();

      // Provider failure: delivery_failed, no progress/milestone record, no academic finding.
      const failed = await build(
        { recipient_user_id: RECIPIENT, purpose: 'reminder', active: true },
        'failed',
      );
      const result = await failed.service.dispatch(context, PROJECT, dto);
      expect(result).toMatchObject({ delivery_state: 'delivery_failed' });
      expect(failed.tx.research_reminders.create).toHaveBeenCalledTimes(1);
      expect(failed.tx.research_progress_records.create).not.toHaveBeenCalled();
      const audited = failed.tx.audit_logs.create.mock.calls.map(
        ([arg]: [{ data: { changes: Record<string, unknown> } }]) =>
          arg.data.changes,
      );
      expect(audited).toContainEqual({
        delivery_state: 'delivery_failed',
        academic_finding: null,
      });
    });
  });

  it('BP-BLUEPRINT-0608-001 FR-020: capstone rules are versioned without defaults and missing authority blocks the activity whatever the level label', () => {
    const rule: CapstoneRule = {
      version: 'cap-v1',
      durationDays: 120,
      examinerRequirement: 'none',
      requiredAuthorities: [...CAPSTONE_AUTHORITIES],
    };
    // Duration and examiner come from the rule; undecided means refuse.
    expect(
      evaluateCapstoneActivity(null, [...CAPSTONE_AUTHORITIES]),
    ).toMatchObject({
      allowed: false,
      code: 'RULE_NOT_CONFIGURED',
    });
    expect(
      evaluateCapstoneActivity({ ...rule, durationDays: null }, [
        ...CAPSTONE_AUTHORITIES,
      ]),
    ).toMatchObject({ allowed: false, code: 'RULE_NOT_CONFIGURED' });
    expect(
      evaluateCapstoneActivity({ ...rule, examinerRequirement: null }, [
        ...CAPSTONE_AUTHORITIES,
      ]),
    ).toMatchObject({ allowed: false, code: 'RULE_NOT_CONFIGURED' });
    expect(evaluateCapstoneActivity(rule, [...CAPSTONE_AUTHORITIES])).toEqual({
      allowed: true,
    });
    // Each missing authority blocks, and the verdict names it.
    for (const authority of CAPSTONE_AUTHORITIES) {
      const held = CAPSTONE_AUTHORITIES.filter((a) => a !== authority);
      expect(evaluateCapstoneActivity(rule, held)).toEqual({
        allowed: false,
        code: 'AUTHORITY_MISSING',
        missing: [authority],
      });
    }
    // The function takes no level label, so "undergraduate" cannot relax it.
    expect(evaluateCapstoneActivity.length).toBe(2);
  });

  it('BP-BLUEPRINT-0609-001 FR-021: a capstone steps through ordered authorities, a missing predecessor stays pending and only an approved result under the published rule contributes', () => {
    expect(capstoneProgression([])).toEqual({
      proposal: 'open',
      supervisor_assignment: 'pending',
      research_or_development: 'pending',
      report_submission: 'pending',
      presentation: 'pending',
    });
    // Presentation without a report submission stays pending.
    expect(
      capstoneProgression([
        'proposal',
        'supervisor_assignment',
        'research_or_development',
      ]),
    ).toMatchObject({ report_submission: 'open', presentation: 'pending' });
    // A skipped predecessor leaves later steps pending even if recorded.
    expect(
      capstoneProgression(['proposal', 'research_or_development']),
    ).toMatchObject({
      supervisor_assignment: 'open',
      research_or_development: 'done',
      report_submission: 'pending',
    });
    expect(
      capstoneProgression([
        'proposal',
        'supervisor_assignment',
        'research_or_development',
        'report_submission',
        'presentation',
      ]).presentation,
    ).toBe('done');
    // A presentation never grades itself.
    expect(capstoneAwardContribution(null, true)).toEqual({
      contributes: false,
    });
    expect(
      capstoneAwardContribution({ assessmentResultApproved: false }, true),
    ).toEqual({ contributes: false });
    expect(
      capstoneAwardContribution({ assessmentResultApproved: true }, null),
    ).toEqual({ contributes: false });
    expect(
      capstoneAwardContribution({ assessmentResultApproved: true }, false),
    ).toEqual({ contributes: false });
    expect(
      capstoneAwardContribution({ assessmentResultApproved: true }, true),
    ).toEqual({ contributes: true });
  });

  it('BP-BLUEPRINT-0595-001 FR-022: every project load carries tenant and school predicates and access needs a relationship, never role rank', async () => {
    const resource: ResearchResourceScope = {
      tenantId: TENANT,
      organizationId: ORG,
      projectId: 'p-1',
      facultyId: 'fac-1',
      departmentId: 'dep-1',
    };
    const actor = (
      over: Partial<ResearchActorScope> = {},
    ): ResearchActorScope => ({
      tenantId: TENANT,
      organizationId: ORG,
      relationships: [
        {
          kind: 'supervisor_assigned',
          projectId: 'p-1',
          purpose: 'supervision',
          active: true,
        },
      ],
      ...over,
    });
    expect(evaluateResearchAccess(resource, actor(), 'supervision')).toEqual({
      allowed: true,
      relationship: 'supervisor_assigned',
    });
    // Cross-tenant and cross-school answer 404 (no existence leak).
    expect(
      evaluateResearchAccess(
        resource,
        actor({ tenantId: 'other' }),
        'supervision',
      ),
    ).toMatchObject({ status: 404 });
    expect(
      evaluateResearchAccess(
        resource,
        actor({ organizationId: 'org-b' }),
        'supervision',
      ),
    ).toMatchObject({ status: 404 });
    // No relationship, other purpose, other project, inactive: 403.
    expect(
      evaluateResearchAccess(
        resource,
        actor({ relationships: [] }),
        'supervision',
      ),
    ).toMatchObject({ status: 403, code: 'AUTHORITY_MISSING' });
    expect(
      evaluateResearchAccess(resource, actor(), 'participant_data'),
    ).toMatchObject({ status: 403 });
    expect(
      evaluateResearchAccess(
        { ...resource, projectId: 'p-2' },
        actor(),
        'supervision',
      ),
    ).toMatchObject({ status: 403 });
    expect(
      evaluateResearchAccess(
        resource,
        actor({
          relationships: [
            {
              kind: 'supervisor_assigned',
              projectId: 'p-1',
              purpose: 'supervision',
              active: false,
            },
          ],
        }),
        'supervision',
      ),
    ).toMatchObject({ status: 403 });
    // Faculty/department are resource attributes the appointment must equal.
    const dean = (attributeId: string) =>
      actor({
        relationships: [
          {
            kind: 'appointment_faculty',
            projectId: null,
            purpose: 'result',
            active: true,
            attributeId,
          },
        ],
      });
    expect(
      evaluateResearchAccess(resource, dean('fac-1'), 'result'),
    ).toMatchObject({ allowed: true });
    expect(
      evaluateResearchAccess(resource, dean('fac-9'), 'result'),
    ).toMatchObject({ allowed: false, status: 403 });
    expect(
      evaluateResearchAccess(
        { ...resource, facultyId: null },
        dean('fac-1'),
        'result',
      ),
    ).toMatchObject({ allowed: false });

    // The real loader predicates tenant and school; a project outside is a 404.
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = {
      research_projects: { findFirst },
    } as unknown as PrismaService;
    const context = universityTestContext(TENANT, 'u-1', 'admin', ORG);
    await expect(
      loadProjectForCaller(prisma, context, 'p-1'),
    ).rejects.toMatchObject({ status: 404 });
    const where = findFirst.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(TENANT);
    expect(where.student_program_enrollments.is.tenant_id).toBe(TENANT);
    expect(where.student_program_enrollments.is.programs.is).toEqual({
      tenant_id: TENANT,
      organization_id: { in: [ORG] },
    });
  });

  it('BP-BLUEPRINT-0600-001 FR-023: intervals keep the school timezone and compare as school-local days', () => {
    // 23:30 UTC on 20 Nov is already 21 Nov in Lagos (+01:00) but still 20 Nov in UTC.
    const verdict = evaluateSchoolInterval({
      startsAt: '2026-11-20T23:30:00Z',
      endsAt: '2026-11-21T01:00:00Z',
      timezone: 'Africa/Lagos',
      timezoneRuleVersion: 'tz-2026a',
    });
    expect(verdict).toEqual({
      ok: true,
      startDay: '2026-11-21',
      endDay: '2026-11-21',
      durationMs: 90 * 60 * 1000,
    });
    // The deadline day is the school-local day, not UTC midnight.
    const now = Date.parse('2026-11-20T23:30:00Z');
    expect(compareToSchoolDeadline(now, '2026-11-20', 'Africa/Lagos')).toBe(
      'after_deadline',
    );
    expect(compareToSchoolDeadline(now, '2026-11-20', 'UTC')).toBe(
      'on_deadline_day',
    );
    expect(compareToSchoolDeadline(now, '2026-11-21', 'Africa/Lagos')).toBe(
      'on_deadline_day',
    );
    expect(compareToSchoolDeadline(now, '2026-11-22', 'Africa/Lagos')).toBe(
      'before_deadline',
    );
    // Invalid timezone, missing offset and missing rule version are refused.
    const base = {
      startsAt: '2026-11-20T09:00:00+01:00',
      endsAt: '2026-11-20T10:00:00+01:00',
      timezone: 'Africa/Lagos',
      timezoneRuleVersion: 'tz-2026a',
    };
    expect(
      evaluateSchoolInterval({ ...base, timezone: 'Africa/Nowhere' }),
    ).toEqual({ ok: false, reason: 'TIMEZONE_INVALID' });
    expect(
      evaluateSchoolInterval({ ...base, startsAt: '2026-11-20T09:00:00' }),
    ).toEqual({ ok: false, reason: 'INSTANT_INVALID' });
    expect(
      evaluateSchoolInterval({ ...base, timezoneRuleVersion: '' }),
    ).toEqual({ ok: false, reason: 'TIMEZONE_RULE_VERSION_REQUIRED' });
  });
});
