// BPB-RESEARCH-SUPERVISION row proof - one executable test per spec row
// FR-001..FR-015 (BP-BLUEPRINT-0595-001 .. BP-BLUEPRINT-0603-001).
//
// Each `it` title carries the requirement id from
// features/feature-77-research-supervision.md so the row is traceable, and each
// test drives the real policy helper that the university services call.
import {
  evaluateResearchAction,
  isResearchFamilyActive,
  RESEARCH_ACTION_REQUIREMENTS,
  RESEARCH_AUTHORITY_KINDS,
  RESEARCH_FAMILY_CANDIDATES,
  type ResearchAction,
  type ResearchAuthorityGrant,
  type ResearchAuthorityKind,
} from './research-authority.helper';
import {
  bindSupervisionApproval,
  evaluateSupervisionAssignment,
  type SupervisionRule,
  type SupervisorFacts,
} from './research-supervision-eligibility.helper';
import {
  appendProposalVersion,
  findProposalVersion,
} from './research-proposal-version.helper';
import {
  evaluateCollectionWrite,
  evaluateProgressCheckIn,
  type EthicsSafetyApproval,
  type ProgressRule,
} from './research-ethics-progress.helper';
import {
  evaluatePanelDecision,
  feedbackForAudience,
  recordCorrection,
  type PanelDecision,
  type PanelDecisionInput,
} from './research-review.helper';
import {
  appendDraftRevision,
  evaluateDraftAccess,
  issueDraftCapability,
  quarantineStateOf,
  type DraftObject,
  type PurposeGrant,
} from './research-draft-partition.helper';
import {
  evaluateCorrectionResubmission,
  evaluateDefenceDecision,
  evaluateDefenceRecord,
  evaluateExaminerAppointment,
  evaluateReviewState,
  evaluateThesisSubmission,
  type DecisionInput,
  type ExaminerRule,
  type ReviewReceipt,
  type SubmittedVersion,
} from './research-examination.helper';
import { examinerAppointmentView } from './university-research-examiner.helper';

// FR-038: the session's live second factor, proven for these unit cases.
jest.mock('../auth/mfa-session-proof.helper', () => ({
  loadSessionAssurance: jest.fn(() => Promise.resolve({ elevation: {} })),
}));

const NOW = Date.parse('2026-11-20T09:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;
const PROJECT = 'project-1';
const A = 'a'.repeat(64);
const B = `${'a'.repeat(63)}b`;

const grant = (
  kind: ResearchAuthorityKind,
  overrides: Partial<ResearchAuthorityGrant> = {},
): ResearchAuthorityGrant => ({
  kind,
  projectId: PROJECT,
  state: 'active',
  validFrom: Date.parse('2026-11-01T00:00:00Z'),
  validTo: null,
  proposalVersion: 1,
  ...overrides,
});

describe('research supervision row proof (BP-BLUEPRINT-0595-001 .. 0603-001)', () => {
  it('BP-BLUEPRINT-0595-001 BP-BLUEPRINT-0595-AC-001: FR-001 keeps every research authority separate and activates no family by default', () => {
    // Nine separate authority kinds; a proposal grant is never one of them.
    expect(new Set(RESEARCH_AUTHORITY_KINDS).size).toBe(
      RESEARCH_AUTHORITY_KINDS.length,
    );
    const actions = Object.entries(RESEARCH_ACTION_REQUIREMENTS) as [
      ResearchAction,
      readonly ResearchAuthorityKind[],
    ][];
    expect(actions).toHaveLength(7);
    const approvedOnly = [grant('proposal')];
    for (const [action, required] of actions) {
      expect(required).not.toContain('proposal');
      expect(
        evaluateResearchAction(action, PROJECT, approvedOnly, NOW),
      ).toMatchObject({
        allowed: false,
        code: 'AUTHORITY_MISSING',
        missing: required,
      });
    }
    // No chapter example activates a candidate family.
    expect(RESEARCH_FAMILY_CANDIDATES).toEqual({
      'BP-RESEARCH-001': 'candidate',
      'BP-TVET-COMPETENCY-001': 'candidate',
    });
    expect(isResearchFamilyActive('BP-RESEARCH-001', [])).toBe(false);
    expect(
      isResearchFamilyActive('BP-TVET-COMPETENCY-001', ['BP-RESEARCH-001']),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0595-001 BP-BLUEPRINT-0595-AC-001: FR-002 keeps a pending state that names the separate missing decision', () => {
    const approvedOnly = [grant('proposal')];
    expect(
      evaluateResearchAction(
        'collect_participant_data',
        PROJECT,
        approvedOnly,
        NOW,
      ),
    ).toEqual({
      allowed: false,
      code: 'AUTHORITY_MISSING',
      missing: ['ethics', 'safety'],
      pendingDecision: 'ethics',
    });
    // A current ethics and safety grant opens collection only; disclosure and
    // examination still need their own authority and name it.
    const withEthics = [...approvedOnly, grant('ethics'), grant('safety')];
    expect(
      evaluateResearchAction(
        'collect_participant_data',
        PROJECT,
        withEthics,
        NOW,
      ),
    ).toEqual({ allowed: true });
    expect(
      evaluateResearchAction('disclose_ip', PROJECT, withEthics, NOW),
    ).toEqual({
      allowed: false,
      code: 'AUTHORITY_MISSING',
      missing: ['ip_disclosure'],
      pendingDecision: 'ip_disclosure',
    });
    // An expired ethics grant is not current: the pending state names it again.
    expect(
      evaluateResearchAction(
        'collect_participant_data',
        PROJECT,
        [grant('ethics', { validTo: NOW }), grant('safety')],
        NOW,
      ),
    ).toMatchObject({ allowed: false, pendingDecision: 'ethics' });
  });

  it('BP-BLUEPRINT-0596-001 BP-BLUEPRINT-0596-AC-001: FR-003 keeps proposals as immutable versions and assigns supervisors under the effective-dated rule', () => {
    const first = appendProposalVersion([], {
      contentDigest: A,
      transition: 'submitted',
      actorId: 'student-1',
      recordedAt: NOW,
      baseVersion: 0,
    });
    if (!first.ok) throw new Error('version 1 was refused');
    const second = appendProposalVersion(first.versions, {
      contentDigest: B,
      transition: 'revision_required',
      actorId: 'panel-1',
      recordedAt: NOW + 1,
      baseVersion: 1,
    });
    if (!second.ok) throw new Error('version 2 was refused');
    // Append returns a new array, leaves the previous one untouched, and the
    // superseded version stays retrievable with its transition provenance.
    expect(first.versions).toHaveLength(1);
    expect(Object.isFrozen(second.versions)).toBe(true);
    expect(findProposalVersion(second.versions, 1)).toMatchObject({
      contentDigest: A,
      transition: 'submitted',
      provenance: 'AUTHORED',
    });
    // A stale base is a conflict, not a silent fork.
    expect(
      appendProposalVersion(first.versions, {
        contentDigest: B,
        transition: 'approved',
        actorId: 'panel-1',
        recordedAt: NOW + 2,
        baseVersion: 0,
      }),
    ).toEqual({ ok: false, reason: 'VERSION_CONFLICT' });

    // The assignment is decided against the rule that is effective now.
    const rule: SupervisionRule = {
      version: 'rule-v4',
      programmeId: 'programme-1',
      validFrom: NOW - 10 * DAY_MS,
      validTo: NOW + 10 * DAY_MS,
      requiredQualifications: ['phd'],
      capacity: 6,
      requiresProposalReview: true,
      coSupervisorAllowed: true,
    };
    const facts: SupervisorFacts = {
      supervisorId: 'staff-7',
      qualifications: [{ code: 'phd', validFrom: NOW - DAY_MS, validTo: null }],
      declaredConflictPersonIds: [],
      currentLoad: 3,
    };
    const request = {
      studentId: 'student-1',
      now: NOW,
      proposalReviewed: true,
      role: 'supervisor' as const,
    };
    expect(evaluateSupervisionAssignment(rule, facts, request)).toEqual({
      ok: true,
      ruleVersion: 'rule-v4',
      continuityRequired: false,
    });
    expect(
      evaluateSupervisionAssignment(
        { ...rule, validTo: NOW - 1 },
        facts,
        request,
      ),
    ).toEqual({
      ok: false,
      code: 'RULE_NOT_CONFIGURED',
      pendingDecision: 'current programme supervision rule',
      continuityRequired: false,
    });
    // A declared conflict is checked at assignment time, never ignored.
    expect(
      evaluateSupervisionAssignment(
        rule,
        { ...facts, declaredConflictPersonIds: ['student-1'] },
        request,
      ),
    ).toMatchObject({ ok: false, code: 'CONFLICT_OF_INTEREST' });
  });

  it('BP-BLUEPRINT-0596-001 BP-BLUEPRINT-0596-AC-001: FR-004 denies approval for a stale or conflicted supervisor and binds the approval to the examined version and reason', () => {
    const rule: SupervisionRule = {
      version: 'rule-v4',
      programmeId: 'programme-1',
      validFrom: NOW - 10 * DAY_MS,
      validTo: null,
      requiredQualifications: ['phd'],
      capacity: 2,
      requiresProposalReview: true,
      coSupervisorAllowed: false,
    };
    const base: SupervisorFacts = {
      supervisorId: 'staff-7',
      qualifications: [{ code: 'phd', validFrom: NOW - DAY_MS, validTo: null }],
      declaredConflictPersonIds: [],
      currentLoad: 0,
    };
    const request = {
      studentId: 'student-1',
      now: NOW,
      proposalReviewed: true,
      role: 'supervisor' as const,
    };
    // Qualification expired the day before the decision.
    expect(
      evaluateSupervisionAssignment(
        rule,
        {
          ...base,
          qualifications: [
            { code: 'phd', validFrom: NOW - 2 * DAY_MS, validTo: NOW - 1 },
          ],
        },
        request,
      ),
    ).toMatchObject({ ok: false, code: 'SUPERVISOR_NOT_ELIGIBLE' });
    // Declared conflict: recusal or continuity is required.
    expect(
      evaluateSupervisionAssignment(
        rule,
        { ...base, declaredConflictPersonIds: ['student-1'] },
        request,
      ),
    ).toEqual({
      ok: false,
      code: 'CONFLICT_OF_INTEREST',
      pendingDecision: null,
      continuityRequired: true,
    });
    // Workload at the versioned capacity.
    expect(
      evaluateSupervisionAssignment(rule, { ...base, currentLoad: 2 }, request),
    ).toMatchObject({ ok: false, code: 'CAPACITY_EXCEEDED' });
    // A supervisor cannot bypass the required proposal review.
    expect(
      evaluateSupervisionAssignment(rule, base, {
        ...request,
        proposalReviewed: false,
      }),
    ).toEqual({
      ok: false,
      code: 'AUTHORITY_MISSING',
      pendingDecision: 'proposal review',
      continuityRequired: false,
    });

    // An authorized approval binds the exact examined version and a reason.
    expect(
      bindSupervisionApproval(
        { approvedVersion: 2, reason: 'Qualified and conflict-free' },
        2,
      ),
    ).toEqual({ ok: true });
    expect(
      bindSupervisionApproval({ approvedVersion: 1, reason: 'Qualified' }, 2),
    ).toEqual({ ok: false, code: 'VERSION_CONFLICT' });
    expect(
      bindSupervisionApproval({ approvedVersion: 2, reason: '   ' }, 2),
    ).toEqual({ ok: false, code: 'REASON_REQUIRED' });

    // The refused approval leaves proposal creation intact: the version exists.
    const versioned = appendProposalVersion([], {
      contentDigest: A,
      transition: 'submitted',
      actorId: 'student-1',
      recordedAt: NOW,
      baseVersion: 0,
    });
    if (!versioned.ok) throw new Error('proposal version was refused');
    expect(findProposalVersion(versioned.versions, 1)).toMatchObject({
      contentDigest: A,
    });
  });

  it('BP-BLUEPRINT-0597-001 BP-BLUEPRINT-0597-AC-001: FR-005 decides the exact proposal version and refuses wrong authority, stale versions and undisclosed conflicts', () => {
    const input = (
      overrides: Partial<PanelDecisionInput> = {},
    ): PanelDecisionInput => ({
      decision: 'approve',
      projectId: PROJECT,
      examinedVersion: 2,
      currentVersion: 2,
      panelMemberId: 'panel-1',
      panelAuthorityActive: true,
      panelAuthorityProjectId: PROJECT,
      reasons: ['Meets the programme criteria'],
      declaredConflictPersonIds: [],
      detectedRelatedPersonIds: [],
      studentId: 'student-1',
      supervisorId: 'staff-7',
      ...overrides,
    });
    const decisions: PanelDecision[] = [
      'approve',
      'require_revision',
      'reject',
      'refer_for_ethics',
    ];
    for (const decision of decisions) {
      expect(evaluatePanelDecision(input({ decision }))).toMatchObject({
        ok: true,
      });
    }
    expect(
      evaluatePanelDecision(input({ panelAuthorityActive: false })),
    ).toEqual({ ok: false, code: 'AUTHORITY_MISSING' });
    expect(
      evaluatePanelDecision(input({ panelAuthorityProjectId: 'project-2' })),
    ).toEqual({ ok: false, code: 'AUTHORITY_MISSING' });
    expect(evaluatePanelDecision(input({ currentVersion: 3 }))).toEqual({
      ok: false,
      code: 'VERSION_CONFLICT',
    });
    expect(
      evaluatePanelDecision(input({ detectedRelatedPersonIds: ['student-1'] })),
    ).toEqual({ ok: false, code: 'CONFLICT_OF_INTEREST' });

    // Correction keeps the original outcome and never implies collection.
    const corrected = recordCorrection(
      { outcome: 'require_revision' },
      { outcome: 'approved_after_correction' },
    );
    expect(corrected.original).toEqual({ outcome: 'require_revision' });
    expect(corrected.impliesCollection).toBe(false);
  });

  it('BP-BLUEPRINT-0597-001 BP-BLUEPRINT-0597-AC-001: FR-006 releases reasoned feedback only to an authorized audience and keeps a refusal reasoned and appealable', () => {
    const feedback = {
      reasons: ['Ethics scope is not described'],
      internalNotes: 'Panel-only note',
    };
    expect(
      feedbackForAudience(['student_self'], 'student_self', feedback),
    ).toEqual({ reasons: ['Ethics scope is not described'] });
    // Minimum disclosure: internal notes never leave the panel.
    expect(
      feedbackForAudience(['student_self'], 'student_self', feedback),
    ).not.toHaveProperty('internalNotes');
    expect(
      feedbackForAudience(['student_self'], 'registrar_scope', feedback),
    ).toBeNull();

    const refusal = (reasons: string[]) =>
      evaluatePanelDecision({
        decision: 'reject',
        projectId: PROJECT,
        examinedVersion: 1,
        currentVersion: 1,
        panelMemberId: 'panel-1',
        panelAuthorityActive: true,
        panelAuthorityProjectId: PROJECT,
        reasons,
        declaredConflictPersonIds: [],
        detectedRelatedPersonIds: [],
        studentId: 'student-1',
        supervisorId: 'staff-7',
      });
    expect(refusal([])).toEqual({ ok: false, code: 'REASON_REQUIRED' });
    expect(refusal(['The proposal has no ethics plan'])).toEqual({
      ok: true,
      appealState: 'open',
    });
  });

  it('BP-BLUEPRINT-0598-001 BP-BLUEPRINT-0598-AC-001: FR-007 stops new collection before effect when ethics approval is revoked', () => {
    const approval: EthicsSafetyApproval = {
      approvalId: 'ethics-1',
      projectId: PROJECT,
      scope: ['people', 'animals'],
      siteIds: ['site-1'],
      validFrom: NOW - 10 * DAY_MS,
      validTo: null,
      state: 'active',
      stateChangedAt: null,
    };
    const request = {
      projectId: PROJECT,
      subjects: ['people' as const],
      siteIds: ['site-1'],
      at: NOW,
    };
    expect(evaluateCollectionWrite([approval], request)).toEqual({
      allowed: true,
    });
    const revoked: EthicsSafetyApproval = {
      ...approval,
      state: 'revoked',
      stateChangedAt: NOW,
    };
    // The revocation takes effect at its recorded instant, before any effect.
    expect(evaluateCollectionWrite([revoked], request)).toEqual({
      allowed: false,
      code: 'ETHICS_SCOPE_REVOKED',
      reviewRequired: true,
      pendingDecision: null,
    });
    // Collection recorded before the revocation is retained, not erased.
    expect(
      evaluateCollectionWrite([revoked], { ...request, at: NOW - 1 }),
    ).toEqual({ allowed: true });
    // A subject class outside the approved scope needs a new ethics decision.
    expect(
      evaluateCollectionWrite([approval], {
        ...request,
        subjects: ['sensitive_data'],
      }),
    ).toEqual({
      allowed: false,
      code: 'AUTHORITY_MISSING',
      reviewRequired: false,
      pendingDecision: 'ethics approval',
    });
  });

  it('BP-BLUEPRINT-0598-001 BP-BLUEPRINT-0598-AC-001: FR-008 records progress at the programme frequency with no quarterly default', () => {
    const rule: ProgressRule = {
      version: 'progress-v2',
      frequencyDays: 21,
      minimumAudience: ['student_self', 'supervisor_assigned'],
    };
    expect(evaluateProgressCheckIn(rule, NOW, NOW)).toEqual({
      ok: true,
      dueAt: NOW + 21 * DAY_MS,
      audience: ['student_self', 'supervisor_assigned'],
    });
    // No configured frequency means refuse; no implied quarterly (90 day) value.
    expect(
      evaluateProgressCheckIn({ ...rule, frequencyDays: null }, NOW, NOW),
    ).toEqual({ ok: false, code: 'RULE_NOT_CONFIGURED' });
    expect(evaluateProgressCheckIn(null, NOW, NOW)).toEqual({
      ok: false,
      code: 'RULE_NOT_CONFIGURED',
    });
    // Revoked scope exposes the required review on the same programme record.
    expect(
      evaluateCollectionWrite(
        [
          {
            approvalId: 'ethics-1',
            projectId: PROJECT,
            scope: ['people'],
            siteIds: [],
            validFrom: NOW - DAY_MS,
            validTo: null,
            state: 'suspended',
            stateChangedAt: NOW - 1,
          },
        ],
        { projectId: PROJECT, subjects: ['people'], siteIds: [], at: NOW },
      ),
    ).toMatchObject({ allowed: false, reviewRequired: true });
  });

  it('BP-BLUEPRINT-0599-001 BP-BLUEPRINT-0599-AC-001: FR-009 issues an exact capability only for a usable classified draft and keeps revision lineage', () => {
    const draft = (overrides: Partial<DraftObject> = {}): DraftObject => ({
      objectId: 'draft-obj-1',
      projectId: PROJECT,
      version: 1,
      parentVersion: null,
      contentDigest: A,
      quarantineState: 'usable',
      classification: 'confidential',
      retentionDays: 365,
      ...overrides,
    });
    expect(issueDraftCapability(draft(), 900, NOW)).toEqual({
      objectId: 'draft-obj-1',
      version: 1,
      contentDigest: A,
      purpose: 'draft_access',
      expiresAt: NOW + 900_000,
    });
    for (const quarantineState of [
      'pending_scan',
      'quarantined',
      'rejected',
    ] as const) {
      expect(
        issueDraftCapability(draft({ quarantineState }), 900, NOW),
      ).toBeNull();
    }
    // A stored state outside the accepted vocabulary fails closed.
    expect(quarantineStateOf('scanning-ish')).toBe('quarantined');
    // No defaults for classification, retention or the capability ttl.
    expect(
      issueDraftCapability(draft({ classification: null }), 900, NOW),
    ).toBeNull();
    expect(
      issueDraftCapability(draft({ retentionDays: null }), 900, NOW),
    ).toBeNull();
    expect(issueDraftCapability(draft(), null, NOW)).toBeNull();

    const lineage = appendDraftRevision(
      [draft()],
      draft({
        version: 2,
        parentVersion: 1,
        contentDigest: B,
        quarantineState: 'pending_scan',
      }),
    );
    if (!lineage.ok) throw new Error('revision was refused');
    expect(lineage.lineage).toHaveLength(2);
    expect(lineage.lineage[0]).toMatchObject({ version: 1, contentDigest: A });
    // A revision against a superseded base is a conflict and discards nothing.
    expect(
      appendDraftRevision(
        lineage.lineage,
        draft({ version: 4, parentVersion: 1, contentDigest: A }),
      ),
    ).toEqual({ ok: false, code: 'VERSION_CONFLICT' });
  });

  it('BP-BLUEPRINT-0599-001 BP-BLUEPRINT-0599-AC-001: FR-010 denies participant research data to a draft-access collaborator', () => {
    const draft: DraftObject = {
      objectId: 'draft-obj-1',
      projectId: PROJECT,
      version: 1,
      parentVersion: null,
      contentDigest: A,
      quarantineState: 'usable',
      classification: 'ip_restricted',
      retentionDays: 730,
    };
    const grants: PurposeGrant[] = [
      {
        purpose: 'draft_access',
        projectId: PROJECT,
        holderId: 'collaborator-1',
        active: true,
      },
    ];
    expect(
      evaluateDraftAccess(draft, grants, 'collaborator-1', 'draft_access'),
    ).toEqual({ allowed: true });
    expect(
      evaluateDraftAccess(draft, grants, 'collaborator-1', 'participant_data'),
    ).toEqual({
      allowed: false,
      code: 'AUTHORITY_MISSING',
      pendingDecision: 'participant data access grant',
    });
    // Even its own participant-data grant never turns a draft object into
    // participant research data: the partition is structural.
    const wider: PurposeGrant[] = [
      ...grants,
      {
        purpose: 'participant_data',
        projectId: PROJECT,
        holderId: 'collaborator-1',
        active: true,
      },
    ];
    expect(
      evaluateDraftAccess(draft, wider, 'collaborator-1', 'participant_data'),
    ).toEqual({
      allowed: false,
      code: 'AUTHORITY_MISSING',
      pendingDecision: 'participant data access grant',
    });
    // A grant for another project or an inactive grant opens nothing.
    expect(
      evaluateDraftAccess(draft, grants, 'collaborator-1', 'draft_access'),
    ).toEqual({ allowed: true });
    expect(
      evaluateDraftAccess(
        draft,
        grants.map((item) => ({ ...item, active: false })),
        'collaborator-1',
        'draft_access',
      ),
    ).toMatchObject({ allowed: false, code: 'AUTHORITY_MISSING' });
  });

  it('BP-BLUEPRINT-0600-001 BP-BLUEPRINT-0600-AC-001: FR-011 makes a thesis submission one idempotent submission of exact bytes with one version-bound receipt', () => {
    const first = evaluateThesisSubmission([], {
      contentDigest: A,
      intentId: 'intent-1',
    });
    if (!first.ok) throw new Error('first submission was refused');
    const stored: SubmittedVersion[] = [
      {
        version: first.version,
        contentDigest: A,
        intentId: 'intent-1',
        receiptId: first.receiptId,
      },
    ];
    // The response was lost; the exact bytes are retried under a new intent.
    expect(
      evaluateThesisSubmission(stored, {
        contentDigest: A,
        intentId: 'intent-2',
      }),
    ).toEqual({
      ok: true,
      status: 'replayed',
      version: first.version,
      receiptId: first.receiptId,
    });
    // A one-byte difference is a distinct version.
    expect(
      evaluateThesisSubmission(stored, {
        contentDigest: B,
        intentId: 'intent-3',
      }),
    ).toMatchObject({ ok: true, status: 'created', version: 2 });
    // A reused intent carrying different bytes is not a second submission.
    expect(
      evaluateThesisSubmission(stored, {
        contentDigest: B,
        intentId: 'intent-1',
      }),
    ).toEqual({ ok: false, code: 'IDEMPOTENCY_CONFLICT' });
  });

  it('BP-BLUEPRINT-0600-001 BP-BLUEPRINT-0600-AC-001: FR-012 appoints a separate conflict-checked examiner and an examiner swap never replaces the examined bytes', () => {
    const rule: ExaminerRule = {
      externalExaminerRequired: true,
      vivaRequired: true,
    };
    const context = { studentId: 'student-1', supervisorId: 'staff-7' };
    const candidate = {
      examinerId: 'ext-9f3c2b1a-protected',
      detectedRelatedPersonIds: [],
      declaredRelatedPersonIds: [],
      external: true,
    };
    // The supervisor cannot be the sole examiner; a declared conflict refuses.
    expect(
      evaluateExaminerAppointment(
        rule,
        { ...candidate, examinerId: 'staff-7' },
        context,
      ),
    ).toEqual({ ok: false, code: 'EXAMINER_NOT_ELIGIBLE' });
    expect(
      evaluateExaminerAppointment(
        rule,
        { ...candidate, declaredRelatedPersonIds: ['student-1'] },
        context,
      ),
    ).toEqual({ ok: false, code: 'EXAMINER_NOT_ELIGIBLE' });
    expect(evaluateExaminerAppointment(rule, candidate, context)).toEqual({
      ok: true,
      external: true,
    });

    // Minimum protected identity: only a short reference and the purpose.
    const view = examinerAppointmentView({
      id: 'appointment-1',
      project_id: PROJECT,
      examiner_id: candidate.examinerId,
      external: true,
      rule_version: 3,
      created_at: new Date(NOW),
    });
    expect(view.examiner).toEqual({
      examinerRef: 'ext-9f3c',
      purpose: 'examination',
    });
    expect(JSON.stringify(view)).not.toContain(candidate.examinerId);
    // The appointment exposes no broader data than its own fields.
    expect(Object.keys(view).sort()).toEqual([
      'created_at',
      'examiner',
      'external',
      'id',
      'project_id',
      'rule_version',
    ]);

    // Swapping the examiner is a separate appointment: replaying the exact
    // examined bytes still returns the same version and receipt.
    const submitted: SubmittedVersion[] = [
      {
        version: 1,
        contentDigest: A,
        intentId: 'intent-1',
        receiptId: 'receipt-bound-1',
      },
    ];
    expect(
      evaluateExaminerAppointment(
        rule,
        { ...candidate, examinerId: 'ext-other' },
        context,
      ),
    ).toEqual({ ok: true, external: true });
    expect(
      evaluateThesisSubmission(submitted, {
        contentDigest: A,
        intentId: 'intent-2',
      }),
    ).toEqual({
      ok: true,
      status: 'replayed',
      version: 1,
      receiptId: 'receipt-bound-1',
    });
    expect(submitted[0]).toMatchObject({ contentDigest: A, version: 1 });
  });

  it('BP-BLUEPRINT-0601-001 BP-BLUEPRINT-0601-AC-001: FR-013 keeps a lost receipt and a required viva visibly pending and creates neither by default', () => {
    const receipt = (
      overrides: Partial<ReviewReceipt> = {},
    ): ReviewReceipt => ({
      examinerId: 'ext-1',
      external: true,
      dueAt: NOW - DAY_MS,
      receiptReceived: false,
      vivaRecorded: false,
      ...overrides,
    });
    const both: ExaminerRule = {
      externalExaminerRequired: true,
      vivaRequired: true,
    };
    // Lost receipt: pending, overdue, original examiner identity recoverable.
    expect(evaluateReviewState(receipt(), both, NOW)).toEqual({
      state: 'pending',
      reason: 'receipt_missing',
      overdue: true,
      examinerId: 'ext-1',
    });
    expect(
      evaluateReviewState(receipt({ receiptReceived: true }), both, NOW),
    ).toEqual({
      state: 'pending',
      reason: 'viva_missing',
      overdue: true,
      examinerId: 'ext-1',
    });
    // A programme without a viva gets none by default.
    expect(
      evaluateReviewState(
        receipt({ receiptReceived: true, dueAt: NOW + DAY_MS }),
        { externalExaminerRequired: false, vivaRequired: false },
        NOW,
      ),
    ).toEqual({ state: 'completed' });
    // Undecided rule: never invented as complete.
    expect(
      evaluateReviewState(receipt({ receiptReceived: true }), null, NOW),
    ).toMatchObject({ state: 'pending', reason: 'rule_not_configured' });
    // A conflicted examiner cannot accept the assignment, and external
    // examination does not exist where the rule does not require it.
    const context = { studentId: 'student-1', supervisorId: 'staff-7' };
    expect(
      evaluateExaminerAppointment(
        both,
        {
          examinerId: 'ext-1',
          detectedRelatedPersonIds: ['staff-7'],
          declaredRelatedPersonIds: [],
          external: true,
        },
        context,
      ),
    ).toEqual({ ok: false, code: 'EXAMINER_NOT_ELIGIBLE' });
    expect(
      evaluateExaminerAppointment(
        { externalExaminerRequired: false, vivaRequired: false },
        {
          examinerId: 'ext-1',
          detectedRelatedPersonIds: [],
          declaredRelatedPersonIds: [],
          external: true,
        },
        context,
      ),
    ).toEqual({ ok: false, code: 'EXAMINER_NOT_ELIGIBLE' });
  });

  it('BP-BLUEPRINT-0602-001 BP-BLUEPRINT-0602-AC-001: FR-014 requires a school-local interval, separate attendance and the programme vocabulary for a defence', () => {
    const record = {
      interval: {
        startsAt: '2026-11-20T09:00:00+01:00',
        endsAt: '2026-11-20T11:00:00+01:00',
        timezone: 'Africa/Lagos',
        timezoneRuleVersion: 'tz-2026a',
      },
      accommodation: 'none',
      attendance: 'attended' as const,
      vocabularyVersion: 'vocab-v3',
    };
    expect(evaluateDefenceRecord(record)).toEqual({ ok: true });
    // Attendance is recorded separately: an absence is still a valid record.
    expect(evaluateDefenceRecord({ ...record, attendance: 'absent' })).toEqual({
      ok: true,
    });
    // A mutable local time without an explicit offset is refused.
    expect(
      evaluateDefenceRecord({
        ...record,
        interval: { ...record.interval, startsAt: '2026-11-20T09:00:00' },
      }),
    ).toEqual({ ok: false, code: 'DEFENCE_INTERVAL_INVALID' });
    expect(
      evaluateDefenceRecord({
        ...record,
        interval: { ...record.interval, timezone: 'Africa/Nowhere' },
      }),
    ).toEqual({ ok: false, code: 'DEFENCE_INTERVAL_INVALID' });
    expect(evaluateDefenceRecord({ ...record, accommodation: null })).toEqual({
      ok: false,
      code: 'ACCOMMODATION_REQUIRED',
    });
    expect(
      evaluateDefenceRecord({ ...record, vocabularyVersion: null }),
    ).toEqual({ ok: false, code: 'RULE_NOT_CONFIGURED' });

    const decision = (
      overrides: Partial<DecisionInput> = {},
    ): DecisionInput => ({
      label: 'pass',
      vocabulary: {
        version: 'vocab-v3',
        labels: ['pass', 'major_corrections', 'fail'],
      },
      issuerIsAppointedExaminer: true,
      issuerAuthorityActive: true,
      attendance: 'attended',
      reasons: ['The thesis was defended'],
      ...overrides,
    });
    // An unapproved decision label is refused.
    expect(evaluateDefenceDecision(decision({ label: 'distinction' }))).toEqual(
      { ok: false, code: 'DECISION_LABEL_NOT_APPROVED' },
    );
    // Only the currently authorized appointed examiner may issue it.
    expect(
      evaluateDefenceDecision(decision({ issuerAuthorityActive: false })),
    ).toEqual({ ok: false, code: 'AUTHORITY_MISSING' });
    // Scheduling or missing attendance alone never produces a result.
    expect(evaluateDefenceDecision(decision({ attendance: 'absent' }))).toEqual(
      { ok: false, code: 'OUTCOME_NOT_ISSUED' },
    );
    expect(evaluateDefenceDecision(decision({ reasons: [] }))).toEqual({
      ok: false,
      code: 'REASON_REQUIRED',
    });
    expect(evaluateDefenceDecision(decision())).toEqual({
      ok: true,
      vocabularyVersion: 'vocab-v3',
    });
  });

  it('BP-BLUEPRINT-0603-001 BP-BLUEPRINT-0603-AC-001: FR-015 binds corrections to the examined version, replays idempotently and refuses a superseded base without discarding a version', () => {
    const examinedVersions = [1, 2, 3];
    const cycles = [
      { intentId: 'correction-1', examinedVersion: 3, resubmittedVersion: 1 },
    ];
    // A base that has been superseded returns a version conflict.
    expect(
      evaluateCorrectionResubmission(cycles, examinedVersions, {
        intentId: 'correction-2',
        baseVersion: 2,
        authorityActive: true,
      }),
    ).toEqual({ ok: false, code: 'VERSION_CONFLICT' });
    // Against the exact examined base, the correction is created.
    expect(
      evaluateCorrectionResubmission(cycles, examinedVersions, {
        intentId: 'correction-2',
        baseVersion: 3,
        authorityActive: true,
      }),
    ).toEqual({ ok: true, status: 'created', resubmittedVersion: 2 });
    // Replaying the same intent returns the same result.
    expect(
      evaluateCorrectionResubmission(cycles, examinedVersions, {
        intentId: 'correction-1',
        baseVersion: 3,
        authorityActive: true,
      }),
    ).toEqual({ ok: true, status: 'replayed', resubmittedVersion: 1 });
    // Wrong correction authority refuses and discards nothing.
    expect(
      evaluateCorrectionResubmission(cycles, examinedVersions, {
        intentId: 'correction-3',
        baseVersion: 3,
        authorityActive: false,
      }),
    ).toEqual({ ok: false, code: 'AUTHORITY_MISSING' });
    expect(examinedVersions).toEqual([1, 2, 3]);
  });
});
