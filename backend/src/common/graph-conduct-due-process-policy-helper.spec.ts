import { ValidationPipe } from '@nestjs/common';
import { ConductGateError } from '../disciplinary/conduct/conduct-errors';
import {
  buildIntakeProvenance,
  type IntakeProvenanceInput,
} from '../disciplinary/conduct/conduct-intake-provenance.policy';
import { triageIntake } from '../disciplinary/conduct/conduct-intake-triage.policy';
import { intakeRequestDigest } from '../disciplinary/conduct/conduct-intake.helper';
import {
  PROTECTIVE_ACTIONS,
  assertProtectiveMeasure,
  excludeProtectiveMeasures,
  protectiveMeasuresNeedingEscalation,
  protectiveStatusAt,
} from '../disciplinary/conduct/conduct-protective-measure.policy';
import {
  CONDUCT_PARTITIONS,
  assertNoDangerousnessLabel,
  projectConductForExport,
  projectConductForReader,
  type ConductPartition,
  type ConductRecordFacts,
} from '../disciplinary/conduct/conduct-disclosure.policy';
import {
  resolvePartitionAccess,
  type PurposeGrant,
} from '../disciplinary/conduct/conduct-partition-grant.policy';
import {
  appendCustodyEvent,
  assertEvidenceDisclosable,
  verifyCustodyChain,
  type CustodyEvent,
} from '../disciplinary/conduct/conduct-evidence-custody.policy';
import {
  assertFairProcessForFinding,
  decideAllegations,
  type FairProcessFacts,
  type HearingFinalizeInput,
} from '../disciplinary/conduct/conduct-hearing-finding.policy';
import {
  assertHearingBinding,
  type HearingReceiptFact,
} from '../disciplinary/conduct/conduct-hearing-binding.policy';
import {
  assertExecutionAllowed,
  type ExecutionContext,
} from '../disciplinary/conduct/conduct-outcome-execution.policy';
import { projectAfterAppeal } from '../disciplinary/conduct/conduct-appeal.policy';
import {
  assertNotHeld,
  executeRetentionPlan,
  suppressSmallCells,
  type RetentionPlan,
} from '../disciplinary/conduct/conduct-retention.policy';
import {
  assertPolicyCoversDecision,
  selectCompetentPolicy,
  type ConductPolicyVersion,
} from '../disciplinary/conduct/conduct-policy-version.policy';
import {
  CONDUCT_EFFECTS,
  assertNoAutomaticEffect,
  buildDecisionSupportProposal,
  type ConductEffectInitiator,
} from '../disciplinary/conduct/conduct-no-automation.policy';
import {
  assertRestorativeVoluntary,
  assertRightsGovern,
} from '../disciplinary/conduct/conduct-rights.policy';
import {
  assertNoImposedRestorative,
  assertRightsFactsGovern,
  hasProtectedRightsConflict,
  type ConductRightsFacts,
} from '../disciplinary/conduct/conduct-rights.gate';
import { assertConflictCleared } from '../disciplinary/conduct/conduct-conflict-gate';
import { ConductOfflineDraftService } from '../disciplinary/conduct/conduct-offline-draft.service';
import type { ConductOfflineDraftValidateDto } from '../disciplinary/dto/conduct-offline-draft.dto';
import { UpdateIncidentDto } from '../disciplinary/dto/disciplinary.dto';

/**
 * PRODUCT-D2-BPB-CONDUCT-DUE-PROCESS (features/feature-60-conduct-due-process.md,
 * Acceptance Criteria). D2 is the pure policy layer: every case drives the real
 * pure conduct decisions in backend/src/disciplinary/conduct/*.policy.ts (and the
 * pure gates beside them) against the scenario's Given/When and asserts its
 * Then/And clauses. No database, no service, no effect.
 *
 * Two scenarios are not anchored here because a Then clause has no
 * implementation anywhere (FINDINGS, see the final report of this task):
 * - BP-BLUEPRINT-0740-AC-001: an approved outcome carries no explicit notice or
 *   supersession (conduct-outcome-execution.policy.ts:12-23 OutcomeApproval).
 * - BP-BLUEPRINT-0743-APPEAL-AC-001: no notice of the corrected decision exists
 *   (conduct-appeal.policy.ts:89-94 LearnerProjection carries only the finding
 *   status and history ids).
 */

const TENANT = 'tenant-a';
const OTHER_TENANT = 'tenant-b';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const NOW = new Date('2026-11-20T10:00:00.000Z');

/** Run a gate and return its coded refusal, or null when it allows. */
function codeOf(gate: () => unknown): string | null {
  try {
    gate();
    return null;
  } catch (error) {
    if (error instanceof ConductGateError) return error.code;
    throw error;
  }
}

function intakeInput(
  overrides: Partial<IntakeProvenanceInput> = {},
): IntakeProvenanceInput {
  return {
    reporterUserId: 'reporter-1',
    reporterContactPermitted: true,
    narrative: '  Pushed a classmate near the library at break.  ',
    occurredAt: '2026-11-19T09:15:00+03:00',
    reportedAt: '2026-11-19T11:00:00+03:00',
    schoolTimeZone: 'Africa/Nairobi',
    vocabularyVersion: 'vocab-2026.1',
    policyVersion: 'policy-2026.1',
    ...overrides,
  };
}

function record(): ConductRecordFacts {
  return {
    allegationId: 'allegation-1',
    studentId: 'learner-1',
    learnerStatus: 'allegation',
    narrative: 'reported narrative',
    reporterUserId: 'reporter-1',
    witnessNames: ['Witness One'],
    evidenceIds: ['evidence-1'],
    safeguardingNote: 'safeguarding context',
    outcomeSummary: 'outcome',
    appealSummary: 'appeal',
  };
}

function grant(
  partition: ConductPartition,
  overrides: Partial<PurposeGrant> = {},
): PurposeGrant {
  return {
    partition,
    principalId: 'principal-1',
    tenantId: TENANT,
    organizationId: SCHOOL,
    expiresAt: null,
    ...overrides,
  };
}

function custodyChain(): CustodyEvent[] {
  let chain: CustodyEvent[] = [];
  chain = appendCustodyEvent(chain, {
    kind: 'ingested',
    objectDigest: 'sha256-original',
    custodianId: 'custodian-1',
  });
  chain = appendCustodyEvent(chain, {
    kind: 'released',
    objectDigest: 'sha256-original',
    custodianId: 'custodian-1',
  });
  return chain;
}

function fairFacts(
  overrides: Partial<FairProcessFacts> = {},
): FairProcessFacts {
  return {
    noticeDelivered: true,
    accessibleNotice: true,
    responseOpportunityGiven: true,
    accommodationRequired: false,
    accommodationProvided: false,
    advocatePresent: true,
    approvedExceptionId: null,
    ...overrides,
  };
}

function hearingInput(
  overrides: Partial<HearingFinalizeInput> = {},
): HearingFinalizeInput {
  return {
    ...fairFacts(),
    panel: [
      { memberId: 'panel-1', conflicted: false, current: true },
      { memberId: 'panel-2', conflicted: false, current: true },
    ],
    proofStandard: 'balance_of_probabilities',
    allegations: [
      {
        allegationId: 'allegation-1',
        decision: 'substantiated',
        reasons: 'Two consistent statements and the camera log.',
        proofStandardMet: true,
        dissent: 'Panel member 2 would weigh the camera log lower.',
      },
    ],
    ...overrides,
  };
}

const NOTICE: HearingReceiptFact = {
  receiptKind: 'notice_delivered',
  partyRole: null,
  accessible: true,
  deliveredOn: '2026-11-18',
};
const LEARNER_PRESENT: HearingReceiptFact = {
  receiptKind: 'participant_present',
  partyRole: 'learner',
  accessible: true,
  deliveredOn: null,
};
const ADVOCATE_PRESENT: HearingReceiptFact = {
  receiptKind: 'participant_present',
  partyRole: 'advocate',
  accessible: true,
  deliveredOn: null,
};

function executionContext(
  overrides: Partial<ExecutionContext> = {},
): ExecutionContext {
  return {
    finding: { id: 'finding-1', status: 'substantiated' },
    outcome: {
      id: 'outcome-1',
      findingId: 'finding-1',
      approverId: 'approver-1',
      executorId: 'executor-1',
      outcomeType: 'detention',
      reason: 'Proportionate to a first substantiated incident.',
      localInterval: '2026-11-23/2026-11-23',
      conditions: 'Supervised by the duty teacher.',
    },
    policy: { allowedOutcomeTypes: ['detention', 'suspension'] },
    executorHasPermission: true,
    stayActive: false,
    protectedRightsConflict: false,
    ...overrides,
  };
}

function policyVersion(
  overrides: Partial<ConductPolicyVersion> = {},
): ConductPolicyVersion {
  return {
    id: 'policy-2026',
    jurisdiction: 'KE',
    schoolAuthorityId: 'authority-1',
    effectiveFrom: '2026-01-01T00:00:00.000Z',
    effectiveUntil: null,
    approvedAt: '2025-12-15T00:00:00.000Z',
    violationVocabulary: ['bullying', 'vandalism'],
    proofStandard: 'balance_of_probabilities',
    decisionAuthority: 'conduct_panel',
    outcomeRule: 'proportionate_ladder',
    durationRule: 'school_days',
    repeatTreatment: 'reviewed_individually',
    academicIntegrityTreatment: 'separate_process',
    restorativeOptionAvailable: true,
    appealWindowDays: 10,
    allowedOutcomeTypes: ['detention'],
    ...overrides,
  };
}

function rightsFacts(
  overrides: Partial<ConductRightsFacts> = {},
): ConductRightsFacts {
  return {
    competentPolicyInForce: true,
    accommodationRequired: true,
    accommodationProvided: true,
    advocateNamed: true,
    advocatePresent: true,
    safeguardingEscalated: true,
    safeguardingResponded: true,
    ...overrides,
  };
}

/** A conflict-register reader with fixed rows (tenant + case + person + role). */
function conflictReader(
  rows: {
    tenant_id: string;
    behavior_incident_id: string;
    person_user_id: string;
    role: string;
    conflict_declared: boolean;
  }[],
) {
  return {
    conduct_conflict_checks: {
      findFirst: jest.fn(({ where }: { where: Record<string, string> }) =>
        Promise.resolve(
          rows.find(
            (row) =>
              row.tenant_id === where.tenant_id &&
              row.behavior_incident_id === where.behavior_incident_id &&
              row.person_user_id === where.person_user_id &&
              row.role === where.role,
          ) ?? null,
        ),
      ),
    },
  } as unknown as Parameters<typeof assertConflictCleared>[0];
}

async function conflictCode(promise: Promise<void>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    const response = (error as { getResponse?: () => unknown }).getResponse?.();
    return (response as { code?: string } | undefined)?.code ?? 'UNKNOWN';
  }
}

describe('graph conduct-due-process policy', () => {
  it('BP-BLUEPRINT-0734-AC-001: Intake leaves the learner status at allegation', () => {
    // Given an authorized reporter and a learner named in the report,
    // When a report alleging misconduct is recorded.
    const input = intakeInput();
    const intake = buildIntakeProvenance(input);

    // Then the learner-facing status is "allegation", triage still pending.
    expect(intake.learnerStatus).toBe('allegation');
    expect(intake.triage).toBe('pending');
    // The narrative is stored exactly as reported (not trimmed or rewritten).
    expect(intake.narrative).toBe(input.narrative);

    // And no guilt, sanction or broad disclosure is implied by intake: the
    // intake record has exactly the minimal provenance keys.
    expect(Object.keys(intake).sort()).toEqual(
      [
        'learnerStatus',
        'narrative',
        'occurredAtInstant',
        'policyVersion',
        'reportedAtInstant',
        'reporterUserId',
        'reporterContactPermitted',
        'schoolTimeZone',
        'triage',
        'vocabularyVersion',
      ].sort(),
    );
    expect(
      Object.keys(intake).some((key) =>
        /finding|sanction|guilt|outcome|label|disclos/i.test(key),
      ),
    ).toBe(false);
    // Triage of the same intake never adds a finding, sanction or status.
    for (const immediateDanger of [true, false]) {
      expect(Object.keys(triageIntake({ immediateDanger })).sort()).toEqual([
        'manualResponseRequired',
        'triageStatus',
      ]);
    }
    // A reader with no purpose grant sees only the id and the allegation
    // status: no narrative, reporter, witness or evidence is disclosed.
    expect(projectConductForReader(record(), [])).toEqual({
      allegationId: 'allegation-1',
      learnerStatus: 'allegation',
    });
    expect(codeOf(() => projectConductForExport(record()))).toBe(
      'EXPORT_DENIED',
    );
  });

  it('BP-BLUEPRINT-0735-AC-001: An emergency measure expires or escalates and is never a sanction', () => {
    // Given a current safety authority and triage that requires protection.
    expect(triageIntake({ immediateDanger: true })).toEqual({
      triageStatus: 'emergency_escalation',
      manualResponseRequired: true,
    });
    // When an emergency protective measure is created.
    const measure = assertProtectiveMeasure({
      id: 'measure-1',
      action: 'temporary_separation',
      safetyAuthorityId: 'safety-1',
      createdAt: '2026-11-20T08:00:00.000Z',
      reviewBy: '2026-11-21T08:00:00.000Z',
      expiresAt: '2026-11-22T08:00:00.000Z',
    });
    // Then it has an expiry and a review-by time.
    expect(measure.kind).toBe('protective_measure');
    expect(measure.reviewBy).toBe('2026-11-21T08:00:00.000Z');
    expect(measure.expiresAt).toBe('2026-11-22T08:00:00.000Z');
    // A measure without a review-by inside its expiry, without a named
    // authority or with a punitive action is refused.
    for (const bad of [
      { reviewBy: '2026-11-23T08:00:00.000Z' },
      { reviewBy: '2026-11-20T07:00:00.000Z' },
      { safetyAuthorityId: ' ' },
      { action: 'suspension' },
      { action: 'expulsion' },
    ]) {
      expect(
        codeOf(() =>
          assertProtectiveMeasure({
            id: 'measure-x',
            action: 'monitoring',
            safetyAuthorityId: 'safety-1',
            createdAt: '2026-11-20T08:00:00.000Z',
            reviewBy: '2026-11-21T08:00:00.000Z',
            expiresAt: '2026-11-22T08:00:00.000Z',
            ...bad,
          }),
        ),
      ).toBe('PROTECTIVE_MEASURE_INVALID');
    }
    expect(PROTECTIVE_ACTIONS).not.toContain('suspension');

    // And it escalates for independent review when overdue or expired.
    expect(protectiveStatusAt(measure, new Date('2026-11-20T12:00:00Z'))).toBe(
      'active',
    );
    expect(protectiveStatusAt(measure, new Date('2026-11-21T09:00:00Z'))).toBe(
      'review_overdue',
    );
    expect(protectiveStatusAt(measure, new Date('2026-11-22T09:00:00Z'))).toBe(
      'expired',
    );
    expect(
      protectiveMeasuresNeedingEscalation(
        [measure],
        new Date('2026-11-20T12:00:00Z'),
      ),
    ).toEqual([]);
    expect(
      protectiveMeasuresNeedingEscalation(
        [measure],
        new Date('2026-11-21T09:00:00Z'),
      ),
    ).toEqual([measure]);

    // And it cannot appear as a finding or sanction.
    const finding = { id: 'finding-1', kind: 'finding' };
    const sanction = { id: 'sanction-1', kind: 'sanction' };
    expect(excludeProtectiveMeasures([finding, measure, sanction])).toEqual([
      finding,
      sanction,
    ]);
  });

  it('BP-BLUEPRINT-0736-AC-001: Distinct versioned records replace one mutable status', async () => {
    // Given a case with separate facts. When a contract proposes one mutable
    // case status for allegation/finding/sanction/appeal, the contract (the
    // incident update DTO under the global whitelist pipe) rejects it.
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    for (const collapsed of [
      { status: 'sanctioned' },
      { resolution_notes: 'found responsible' },
      { tenant_id: OTHER_TENANT },
    ]) {
      await expect(
        pipe.transform(collapsed, {
          type: 'body',
          metatype: UpdateIncidentDto,
        }),
      ).rejects.toBeDefined();
    }

    // Each fact is its own record with its own history: a protective measure
    // is kind protective_measure (never a finding), custody is an append-only
    // sequence, and an appeal correction keeps the original decision id.
    const measure = assertProtectiveMeasure({
      id: 'measure-1',
      action: 'monitoring',
      safetyAuthorityId: 'safety-1',
      createdAt: '2026-11-20T08:00:00.000Z',
      reviewBy: '2026-11-21T08:00:00.000Z',
      expiresAt: '2026-11-22T08:00:00.000Z',
    });
    expect(excludeProtectiveMeasures([measure])).toEqual([]);
    const chain = custodyChain();
    const corrected = appendCustodyEvent(chain, {
      kind: 'correction_appended',
      objectDigest: 'sha256-corrected',
      custodianId: 'custodian-2',
    });
    expect(corrected.map((e) => e.seq)).toEqual([1, 2, 3]);
    expect(corrected.slice(0, 2)).toEqual(chain);
    expect(
      projectAfterAppeal('finding-1', 'substantiated', {
        id: 'appeal-decision-1',
        findingId: 'finding-1',
        outcome: 'overturned',
        reasons: 'New exculpatory evidence.',
        decidedAt: '2026-12-01T00:00:00.000Z',
        reviewerId: 'reviewer-1',
      }).historyDecisionIds,
    ).toEqual(['finding-1', 'appeal-decision-1']);

    // And a mutation from another tenant or leaf cannot use this case's
    // authority: a purpose grant counts only for its exact tenant and leaf.
    const grants = [grant('outcome'), grant('appeal')];
    for (const [tenantId, organizationId] of [
      [OTHER_TENANT, SCHOOL],
      [TENANT, OTHER_SCHOOL],
    ]) {
      expect(
        resolvePartitionAccess({
          principalId: 'principal-1',
          tenantId,
          organizationId,
          requested: ['outcome', 'appeal'],
          grants,
          at: NOW,
        }),
      ).toEqual({ granted: [], denied: ['outcome', 'appeal'] });
    }
    expect(
      resolvePartitionAccess({
        principalId: 'principal-1',
        tenantId: TENANT,
        organizationId: SCHOOL,
        requested: ['outcome', 'appeal'],
        grants,
        at: NOW,
      }),
    ).toEqual({ granted: ['outcome', 'appeal'], denied: [] });
  });

  it('BP-BLUEPRINT-0737-AC-001: Unsupported criminal or external labels are denied', () => {
    // Given permitted contact and narrative and no current referral authority,
    // When the allegation is labelled criminal and outsiders are to be told.
    for (const label of ['criminal', 'Police', ' external_outcome ']) {
      expect(
        codeOf(() =>
          buildIntakeProvenance(
            intakeInput({ label, referralAuthorityCurrent: false }),
          ),
        ),
      ).toBe('LABEL_DENIED');
    }
    // And external referral requires its own current authority.
    expect(
      codeOf(() =>
        buildIntakeProvenance(intakeInput({ externalReferralRequested: true })),
      ),
    ).toBe('EXTERNAL_REFERRAL_UNAUTHORIZED');

    // Then what was actually reported is retained with occurred and reported
    // instants, the school time zone, vocabulary and policy versions.
    const input = intakeInput();
    const intake = buildIntakeProvenance(input);
    expect(intake).toMatchObject({
      reporterUserId: 'reporter-1',
      reporterContactPermitted: true,
      narrative: input.narrative,
      occurredAtInstant: '2026-11-19T06:15:00.000Z',
      reportedAtInstant: '2026-11-19T08:00:00.000Z',
      schoolTimeZone: 'Africa/Nairobi',
      vocabularyVersion: 'vocab-2026.1',
      policyVersion: 'policy-2026.1',
      triage: 'pending',
    });
    // Provenance is required, not invented.
    expect(
      codeOf(() => buildIntakeProvenance(intakeInput({ policyVersion: '' }))),
    ).toBe('MISSING_PROVENANCE');
    expect(
      codeOf(() =>
        buildIntakeProvenance(intakeInput({ schoolTimeZone: 'Mars/Base' })),
      ),
    ).toBe('INVALID_TIME_ZONE');
    // A current referral authority is the separate operation that allows it.
    expect(
      buildIntakeProvenance(
        intakeInput({
          label: 'criminal',
          externalReferralRequested: true,
          referralAuthorityCurrent: true,
        }),
      ).learnerStatus,
    ).toBe('allegation');
  });

  it('BP-BLUEPRINT-0738-AC-001: Witness statements and attachments need their own purpose and custody', () => {
    // Given general incident access (allegation partition only).
    const general = [grant('allegation')];
    // When witness statements are requested through general incident access,
    // Then the purpose partition denies the witness request.
    expect(
      resolvePartitionAccess({
        principalId: 'principal-1',
        tenantId: TENANT,
        organizationId: SCHOOL,
        requested: ['allegation', 'witness', 'protected_evidence'],
        grants: general,
        at: NOW,
      }),
    ).toEqual({
      granted: ['allegation'],
      denied: ['witness', 'protected_evidence'],
    });
    const view = projectConductForReader(record(), ['allegation']);
    expect(view).not.toHaveProperty('witnessNames');
    expect(view).not.toHaveProperty('evidenceIds');
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: false,
          chain: custodyChain(),
          presentedDigest: 'sha256-original',
        }),
      ),
    ).toBe('PURPOSE_NOT_GRANTED');

    // Given an attachment under immutable custody, the intact chain discloses.
    const chain = custodyChain();
    expect(verifyCustodyChain(chain)).toEqual({ ok: true, brokenAt: null });
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: true,
          chain,
          presentedDigest: 'sha256-original',
        }),
      ),
    ).toBeNull();
    // When it is tampered with, the tamper is detected and disclosure refused.
    const tampered = chain.map((e, i) =>
      i === 0 ? { ...e, objectDigest: 'sha256-substituted' } : e,
    );
    expect(verifyCustodyChain(tampered)).toEqual({ ok: false, brokenAt: 1 });
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: true,
          chain: tampered,
          presentedDigest: 'sha256-original',
        }),
      ),
    ).toBe('CUSTODY_BROKEN');
    // A gap in the chain is detected.
    expect(verifyCustodyChain([chain[1]])).toEqual({ ok: false, brokenAt: 2 });
    // A substituted object (digest mismatch) is refused.
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: true,
          chain,
          presentedDigest: 'sha256-substituted',
        }),
      ),
    ).toBe('CUSTODY_BROKEN');
    // A quarantined object is not disclosed.
    const quarantined = appendCustodyEvent(chain, {
      kind: 'quarantined',
      objectDigest: 'sha256-original',
      custodianId: 'custodian-1',
    });
    expect(
      codeOf(() =>
        assertEvidenceDisclosable({
          purposeGranted: true,
          chain: quarantined,
          presentedDigest: 'sha256-original',
        }),
      ),
    ).toBe('DISCLOSURE_DENIED');

    // And correction preserves the lawful original and the attributable gap.
    const corrected = appendCustodyEvent(chain, {
      kind: 'correction_appended',
      objectDigest: 'sha256-corrected',
      custodianId: 'custodian-2',
    });
    expect(corrected.slice(0, chain.length)).toEqual(chain);
    expect(corrected[2]).toMatchObject({
      seq: 3,
      kind: 'correction_appended',
      custodianId: 'custodian-2',
    });
    expect(verifyCustodyChain(corrected).ok).toBe(true);
  });

  it('BP-BLUEPRINT-0739-AC-001: A hearing cannot be finalized by inferring waiver', () => {
    const hearingDate = '2026-11-20';
    // A fully bound hearing finalizes.
    expect(
      codeOf(() =>
        assertHearingBinding(hearingDate, [
          NOTICE,
          LEARNER_PRESENT,
          ADVOCATE_PRESENT,
        ]),
      ),
    ).toBeNull();
    // Absent learner with no recorded absence: silence is not waiver.
    expect(
      codeOf(() =>
        assertHearingBinding(hearingDate, [NOTICE, ADVOCATE_PRESENT]),
      ),
    ).toBe('NOTICE_MISSING');
    // Notice delivered after the hearing, or not accessible, does not bind.
    expect(
      codeOf(() =>
        assertHearingBinding(hearingDate, [
          { ...NOTICE, deliveredOn: '2026-11-21' },
          LEARNER_PRESENT,
          ADVOCATE_PRESENT,
        ]),
      ),
    ).toBe('NOTICE_MISSING');
    expect(
      codeOf(() =>
        assertHearingBinding(hearingDate, [
          { ...NOTICE, accessible: false },
          LEARNER_PRESENT,
          ADVOCATE_PRESENT,
        ]),
      ),
    ).toBe('NOTICE_MISSING');
    // Missing accommodation is refused.
    expect(
      codeOf(() =>
        assertHearingBinding(hearingDate, [
          NOTICE,
          LEARNER_PRESENT,
          ADVOCATE_PRESENT,
          {
            receiptKind: 'accommodation_required',
            partyRole: null,
            accessible: true,
            deliveredOn: null,
          },
        ]),
      ),
    ).toBe('ACCOMMODATION_MISSING');

    // A conflicted or stale panel is refused.
    expect(
      codeOf(() =>
        decideAllegations(
          hearingInput({
            panel: [{ memberId: 'panel-1', conflicted: true, current: true }],
          }),
        ),
      ),
    ).toBe('PANEL_CONFLICT');
    expect(
      codeOf(() =>
        decideAllegations(
          hearingInput({
            panel: [{ memberId: 'panel-1', conflicted: false, current: false }],
          }),
        ),
      ),
    ).toBe('PANEL_CONFLICT');
    expect(codeOf(() => decideAllegations(hearingInput({ panel: [] })))).toBe(
      'PANEL_CONFLICT',
    );
    // Reasoned findings and the proof standard are required.
    expect(
      codeOf(() => decideAllegations(hearingInput({ proofStandard: null }))),
    ).toBe('POLICY_MISSING');

    // An impartial current decision maker applies the proof standard per
    // allegation with reasons and dissent.
    const findings = decideAllegations(
      hearingInput({
        allegations: [
          {
            allegationId: 'allegation-1',
            decision: 'substantiated',
            reasons: 'Consistent statements.',
            proofStandardMet: true,
            dissent: 'One member dissents on weight.',
          },
          {
            allegationId: 'allegation-2',
            decision: 'not_substantiated',
            reasons: 'Single uncorroborated account.',
            proofStandardMet: false,
          },
        ],
      }),
    );
    expect(findings).toEqual([
      {
        allegationId: 'allegation-1',
        decision: 'substantiated',
        reasons: 'Consistent statements.',
        dissent: 'One member dissents on weight.',
        guiltFound: true,
      },
      {
        allegationId: 'allegation-2',
        decision: 'not_substantiated',
        reasons: 'Single uncorroborated account.',
        dissent: null,
        guiltFound: false,
      },
    ]);
  });

  it('BP-BLUEPRINT-0741-AC-001: School-admin and guardian roles do not see every partition', () => {
    // Given a school administrator and a guardian without purpose grants for
    // protected partitions (a role is not a grant).
    for (const principalId of ['school-admin-1', 'guardian-1']) {
      const decision = resolvePartitionAccess({
        principalId,
        tenantId: TENANT,
        organizationId: SCHOOL,
        requested: [...CONDUCT_PARTITIONS],
        grants: [
          // someone else's grants, an expired grant and another school's
          grant('witness', { principalId: 'investigator-1' }),
          grant('safeguarding', {
            principalId,
            expiresAt: '2026-11-19T00:00:00.000Z',
          }),
          grant('appeal', { principalId, organizationId: OTHER_SCHOOL }),
          grant('allegation', { principalId, tenantId: OTHER_TENANT }),
        ],
        at: NOW,
      });
      // Then every protected partition is denied without its exact grant.
      expect(decision).toEqual({
        granted: [],
        denied: [...CONDUCT_PARTITIONS],
      });
    }
    // And only granted partitions are returned.
    const decision = resolvePartitionAccess({
      principalId: 'school-admin-1',
      tenantId: TENANT,
      organizationId: SCHOOL,
      requested: [...CONDUCT_PARTITIONS],
      grants: [
        grant('outcome', { principalId: 'school-admin-1' }),
        grant('allegation', {
          principalId: 'school-admin-1',
          expiresAt: '2026-12-31T00:00:00.000Z',
        }),
      ],
      at: NOW,
    });
    expect(decision).toEqual({
      granted: ['allegation', 'outcome'],
      denied: ['witness', 'protected_evidence', 'safeguarding', 'appeal'],
    });
    const view = projectConductForReader(record(), decision.granted);
    expect(Object.keys(view).sort()).toEqual(
      [
        'allegationId',
        'learnerStatus',
        'narrative',
        'outcomeSummary',
        'reporterUserId',
      ].sort(),
    );
  });

  it('BP-BLUEPRINT-0742-AC-001: Replayed reports yield one intake and triage precedes investigation', async () => {
    // Given a report submitted with an intent identity, When it is replayed
    // (same request, any key order), Then it digests to one intake; a reuse of
    // the intent id for a different report digests differently.
    const report = {
      intent_id: 'intent-1',
      narrative: 'reported narrative',
      student_id: 'learner-1',
      occurred_at: '2026-11-19T06:15:00.000Z',
    };
    const replay = {
      occurred_at: report.occurred_at,
      student_id: report.student_id,
      narrative: report.narrative,
      intent_id: report.intent_id,
    };
    expect(intakeRequestDigest(replay)).toBe(intakeRequestDigest(report));
    expect(
      intakeRequestDigest({ ...report, narrative: 'a different report' }),
    ).not.toBe(intakeRequestDigest(report));

    // Minimum safety triage exists, with manual/emergency escalation.
    expect(triageIntake({ immediateDanger: false })).toEqual({
      triageStatus: 'screened',
      manualResponseRequired: false,
    });
    expect(triageIntake({ immediateDanger: true })).toEqual({
      triageStatus: 'emergency_escalation',
      manualResponseRequired: true,
    });
    // The least restrictive approved time-bounded protective action is used.
    expect(
      codeOf(() =>
        assertProtectiveMeasure({
          id: 'measure-1',
          action: 'exclusion_from_school',
          safetyAuthorityId: 'safety-1',
          createdAt: '2026-11-20T08:00:00.000Z',
          reviewBy: '2026-11-21T08:00:00.000Z',
          expiresAt: '2026-11-22T08:00:00.000Z',
        }),
      ),
    ).toBe('PROTECTIVE_MEASURE_INVALID');

    // And an investigator with an undeclared conflict rushed onto the case is
    // refused; one with a declared conflict is refused; only a current
    // cleared check for this tenant, case and role passes.
    const reader = conflictReader([
      {
        tenant_id: TENANT,
        behavior_incident_id: 'case-1',
        person_user_id: 'investigator-declared',
        role: 'investigator',
        conflict_declared: true,
      },
      {
        tenant_id: TENANT,
        behavior_incident_id: 'case-1',
        person_user_id: 'investigator-clear',
        role: 'investigator',
        conflict_declared: false,
      },
      {
        tenant_id: OTHER_TENANT,
        behavior_incident_id: 'case-1',
        person_user_id: 'investigator-rushed',
        role: 'investigator',
        conflict_declared: false,
      },
    ]);
    expect(
      await conflictCode(
        assertConflictCleared(
          reader,
          TENANT,
          'case-1',
          'investigator-rushed',
          'investigator',
        ),
      ),
    ).toBe('CONFLICT_UNDECLARED');
    expect(
      await conflictCode(
        assertConflictCleared(
          reader,
          TENANT,
          'case-1',
          'investigator-declared',
          'investigator',
        ),
      ),
    ).toBe('CONFLICT_DECLARED');
    expect(
      await conflictCode(
        assertConflictCleared(
          reader,
          TENANT,
          'case-1',
          'investigator-clear',
          'investigator',
        ),
      ),
    ).toBeNull();
    // A cleared investigator still needs a current policy version.
    expect(
      codeOf(() => selectCompetentPolicy([], 'KE', 'authority-1', NOW)),
    ).toBe('POLICY_MISSING');
    expect(
      selectCompetentPolicy([policyVersion()], 'KE', 'authority-1', NOW).id,
    ).toBe('policy-2026');

    // Emergency action cannot erase exculpatory material or the allegation
    // status: triage carries no status or evidence field, and the custody
    // chain only ever grows.
    const triage = triageIntake({ immediateDanger: true });
    expect(triage).not.toHaveProperty('learnerStatus');
    expect(buildIntakeProvenance(intakeInput()).learnerStatus).toBe(
      'allegation',
    );
    const chain = custodyChain();
    const afterQuarantine = appendCustodyEvent(chain, {
      kind: 'quarantined',
      objectDigest: 'sha256-original',
      custodianId: 'safety-1',
    });
    expect(afterQuarantine.slice(0, chain.length)).toEqual(chain);
  });

  it('BP-BLUEPRINT-0743-AC-001: A finding is refused without notice or an advocate', () => {
    // Given accessible notice not given, When a finding is finalized, Then refused.
    for (const facts of [
      { noticeDelivered: false },
      { accessibleNotice: false },
      { responseOpportunityGiven: false },
    ]) {
      expect(codeOf(() => assertFairProcessForFinding(fairFacts(facts)))).toBe(
        'NOTICE_MISSING',
      );
      expect(codeOf(() => decideAllegations(hearingInput(facts)))).toBe(
        'NOTICE_MISSING',
      );
    }
    // Given the authorized advocate is unavailable, Then refused.
    expect(
      codeOf(() =>
        assertFairProcessForFinding(fairFacts({ advocatePresent: false })),
      ),
    ).toBe('ADVOCATE_UNAVAILABLE');
    expect(
      codeOf(() => decideAllegations(hearingInput({ advocatePresent: false }))),
    ).toBe('ADVOCATE_UNAVAILABLE');
    // A blank exception id is not an exception.
    expect(
      codeOf(() =>
        assertFairProcessForFinding(
          fairFacts({ advocatePresent: false, approvedExceptionId: '  ' }),
        ),
      ),
    ).toBe('ADVOCATE_UNAVAILABLE');
    // Until the condition or an authorized exception is evidenced.
    expect(codeOf(() => assertFairProcessForFinding(fairFacts()))).toBeNull();
    expect(
      codeOf(() =>
        assertFairProcessForFinding(
          fairFacts({
            noticeDelivered: false,
            advocatePresent: false,
            approvedExceptionId: 'exception-1',
          }),
        ),
      ),
    ).toBeNull();
  });

  it('BP-BLUEPRINT-0743-FINDING-AC-001: A fully evidenced fair process yields a reasoned decision', () => {
    // Given a fixture with notice, advocate, impartial current decision maker
    // and evidence, Then the evidenced fixture gets a reasoned decision.
    const [decided] = decideAllegations(hearingInput());
    expect(decided).toEqual({
      allegationId: 'allegation-1',
      decision: 'substantiated',
      reasons: 'Two consistent statements and the camera log.',
      dissent: 'Panel member 2 would weigh the camera log lower.',
      guiltFound: true,
    });

    // And fixtures missing notice or advocate, with a conflicted decision
    // maker or an unsupported allegation cannot yield guilt.
    const unfair: Array<[Partial<HearingFinalizeInput>, string]> = [
      [{ noticeDelivered: false }, 'NOTICE_MISSING'],
      [{ advocatePresent: false }, 'ADVOCATE_UNAVAILABLE'],
      [
        { panel: [{ memberId: 'panel-1', conflicted: true, current: true }] },
        'PANEL_CONFLICT',
      ],
      [
        {
          allegations: [
            {
              allegationId: 'allegation-1',
              decision: 'substantiated',
              reasons: 'Suspicion only.',
              proofStandardMet: false,
            },
          ],
        },
        'PROOF_NOT_MET',
      ],
      [
        {
          allegations: [
            {
              allegationId: 'allegation-1',
              decision: 'substantiated',
              reasons: ' ',
              proofStandardMet: true,
            },
          ],
        },
        'REASONS_MISSING',
      ],
    ];
    for (const [overrides, code] of unfair) {
      expect(codeOf(() => decideAllegations(hearingInput(overrides)))).toBe(
        code,
      );
    }

    // When an allegation is dismissed, it carries reasons, no guilt, and
    // cannot silently sanction: execution against it is refused.
    const [dismissed] = decideAllegations(
      hearingInput({
        allegations: [
          {
            allegationId: 'allegation-1',
            decision: 'dismissed',
            reasons: 'Allegation withdrawn and disproven.',
            proofStandardMet: false,
          },
        ],
      }),
    );
    expect(dismissed).toEqual({
      allegationId: 'allegation-1',
      decision: 'dismissed',
      reasons: 'Allegation withdrawn and disproven.',
      dissent: null,
      guiltFound: false,
    });
    expect(
      codeOf(() =>
        assertExecutionAllowed(
          executionContext({
            finding: { id: 'finding-1', status: 'dismissed' },
          }),
        ),
      ),
    ).toBe('FINDING_NOT_VALID');
  });

  it('BP-BLUEPRINT-0743-OUTCOME-EXECUTE-AC-001: Execution applies only the approved outcome of a current valid finding', () => {
    // Given a fair-process finding and valid execution authority, Then only
    // the exact approved proportionate outcome is permitted.
    expect(codeOf(() => assertExecutionAllowed(executionContext()))).toBeNull();

    // And missing permission, active stay, overturned finding and a
    // protected-rights conflict deny before any effect.
    const denied: Array<[Partial<ExecutionContext>, string]> = [
      [{ executorHasPermission: false }, 'EXECUTION_NOT_PERMITTED'],
      [{ stayActive: true }, 'STAY_ACTIVE'],
      [
        { finding: { id: 'finding-1', status: 'overturned' } },
        'FINDING_OVERTURNED',
      ],
      [{ protectedRightsConflict: true }, 'RIGHTS_CONFLICT'],
    ];
    for (const [overrides, code] of denied) {
      expect(
        codeOf(() => assertExecutionAllowed(executionContext(overrides))),
      ).toBe(code);
    }
    // A protected-rights conflict is derived from recorded facts.
    expect(
      hasProtectedRightsConflict(rightsFacts({ advocatePresent: false })),
    ).toBe(true);
    expect(hasProtectedRightsConflict(rightsFacts())).toBe(false);

    // Only the exact approved outcome: another finding's outcome, an outcome
    // type the policy does not permit, or approver==executor are refused.
    const base = executionContext();
    expect(
      codeOf(() =>
        assertExecutionAllowed({
          ...base,
          outcome: { ...base.outcome, findingId: 'finding-2' },
        }),
      ),
    ).toBe('OUTCOME_NOT_FOR_FINDING');
    expect(
      codeOf(() =>
        assertExecutionAllowed({
          ...base,
          outcome: { ...base.outcome, outcomeType: 'expulsion' },
        }),
      ),
    ).toBe('OUTCOME_NOT_PERMITTED');
    expect(
      codeOf(() =>
        assertExecutionAllowed({
          ...base,
          outcome: { ...base.outcome, executorId: 'approver-1' },
        }),
      ),
    ).toBe('SEPARATION_VIOLATION');
    // No sanction policy is invented: with no permitted outcome types nothing
    // can execute.
    expect(
      codeOf(() =>
        assertExecutionAllowed({
          ...base,
          policy: { allowedOutcomeTypes: [] },
        }),
      ),
    ).toBe('OUTCOME_NOT_PERMITTED');

    // Correction and restoration are forward actions: an overturn is a new
    // decision that keeps the original in history.
    const projection = projectAfterAppeal('finding-1', 'substantiated', {
      id: 'appeal-decision-1',
      findingId: 'finding-1',
      outcome: 'overturned',
      reasons: 'Procedural error.',
      decidedAt: '2026-12-01T00:00:00.000Z',
      reviewerId: 'reviewer-1',
    });
    expect(projection).toEqual({
      findingStatus: 'overturned',
      correctedByAppealId: 'appeal-decision-1',
      historyDecisionIds: ['finding-1', 'appeal-decision-1'],
    });
  });

  it('BP-BLUEPRINT-0743-RETENTION-AC-001: A retention plan purges, holds and seals truthfully', () => {
    // Given a reviewed synthetic plan with one permitted purge, one held item
    // and one sealed item, across copies.
    const plan: RetentionPlan = {
      id: 'plan-1',
      approvedBy: 'records-officer-1',
      legalBasisRef: 'school-authority-retention-schedule-v3',
      steps: [
        { copy: 'evidence', action: 'purge', itemId: 'item-purge' },
        { copy: 'backup', action: 'purge', itemId: 'item-purge' },
        { copy: 'evidence', action: 'purge', itemId: 'item-held' },
        { copy: 'projection', action: 'seal', itemId: 'item-sealed' },
        { copy: 'export', action: 'retain', itemId: 'item-kept' },
      ],
    };
    const holds = new Set(['item-held']);
    // When the plan is executed.
    const outcomes = executeRetentionPlan(plan, holds);
    expect(outcomes).toEqual([
      {
        copy: 'evidence',
        itemId: 'item-purge',
        state: 'purged',
        ordinaryReadAllowed: false,
      },
      {
        copy: 'backup',
        itemId: 'item-purge',
        state: 'exception_backup_pending',
        ordinaryReadAllowed: false,
      },
      {
        copy: 'evidence',
        itemId: 'item-held',
        state: 'retained_held',
        ordinaryReadAllowed: true,
      },
      {
        copy: 'projection',
        itemId: 'item-sealed',
        state: 'sealed',
        ordinaryReadAllowed: false,
      },
      {
        copy: 'export',
        itemId: 'item-kept',
        state: 'retained',
        ordinaryReadAllowed: true,
      },
    ]);
    // Only allowed copies are purged; the hold prevents destruction.
    expect(
      outcomes.filter((o) => o.state === 'purged').map((o) => o.itemId),
    ).toEqual(['item-purge']);
    expect(codeOf(() => assertNotHeld('item-held', holds))).toBe(
      'RETENTION_HELD',
    );
    expect(codeOf(() => assertNotHeld('item-purge', holds))).toBeNull();
    // Sealing denies ordinary reads without pretending deletion.
    const sealed = outcomes.find((o) => o.itemId === 'item-sealed');
    expect(sealed?.state).toBe('sealed');
    expect(sealed?.ordinaryReadAllowed).toBe(false);
    // Each copy has a completed or explicit-exception state.
    expect(outcomes).toHaveLength(plan.steps.length);
    // No legal period is invented: an unreviewed plan or no legal basis refuses.
    expect(
      codeOf(() =>
        executeRetentionPlan({ ...plan, legalBasisRef: ' ' }, holds),
      ),
    ).toBe('POLICY_MISSING');
    expect(
      codeOf(() => executeRetentionPlan({ ...plan, approvedBy: '' }, holds)),
    ).toBe('POLICY_MISSING');

    // When aggregates are differenced, a protected learner cannot be identified.
    const cells = [
      { label: 'bullying', count: 1 },
      { label: 'vandalism', count: 12 },
      { label: 'truancy', count: 30 },
    ];
    const suppressed = suppressSmallCells(cells, 5);
    expect(suppressed).toEqual([
      { label: 'bullying', count: null },
      { label: 'vandalism', count: null },
      { label: 'truancy', count: 30 },
    ]);
    expect(codeOf(() => suppressSmallCells(cells, undefined))).toBe(
      'POLICY_MISSING',
    );
    expect(codeOf(() => projectConductForExport(record()))).toBe(
      'EXPORT_DENIED',
    );
  });

  it('BP-BLUEPRINT-0744-AC-001: Expired or incomplete conduct policy refuses only the dependent decision', () => {
    // Given a policy past its effective approval.
    const expired = policyVersion({
      effectiveUntil: '2026-06-30T00:00:00.000Z',
    });
    expect(
      codeOf(() => selectCompetentPolicy([expired], 'KE', 'authority-1', NOW)),
    ).toBe('POLICY_EXPIRED');
    expect(codeOf(() => assertPolicyCoversDecision(expired, NOW))).toBe(
      'POLICY_EXPIRED',
    );
    // An unapproved or other-authority policy is not competent.
    expect(
      codeOf(() =>
        selectCompetentPolicy(
          [
            policyVersion({ approvedAt: null }),
            policyVersion({ schoolAuthorityId: 'authority-2' }),
            policyVersion({ jurisdiction: 'UG' }),
          ],
          'KE',
          'authority-1',
          NOW,
        ),
      ),
    ).toBe('POLICY_MISSING');

    // Given another policy missing the proof standard or the appeal window,
    // Then the refusal names the missing competent element.
    for (const [overrides, element] of [
      [{ proofStandard: null }, 'proofStandard'],
      [{ appealWindowDays: null }, 'appealWindowDays'],
      [{ restorativeOptionAvailable: null }, 'restorativeOptionAvailable'],
    ] as const) {
      let refusal: ConductGateError | null = null;
      try {
        assertPolicyCoversDecision(policyVersion(overrides), NOW);
      } catch (error) {
        refusal = error as ConductGateError;
      }
      expect(refusal?.code).toBe('POLICY_MISSING');
      expect(refusal?.message).toContain(element);
    }

    // Only the dependent decision refuses: a complete current policy for the
    // same school still governs other decisions, and a newer approved version
    // supersedes the expired one.
    const current = policyVersion({
      id: 'policy-2026b',
      effectiveFrom: '2026-07-01T00:00:00.000Z',
    });
    expect(assertPolicyCoversDecision(current, NOW)).toBe(current);
    expect(
      selectCompetentPolicy([expired, current], 'KE', 'authority-1', NOW).id,
    ).toBe('policy-2026b');

    // And no example or automatic sanction is applied: an outcome under a
    // policy that permits nothing cannot execute, and no automatic effect.
    expect(
      codeOf(() =>
        assertExecutionAllowed(
          executionContext({ policy: { allowedOutcomeTypes: [] } }),
        ),
      ),
    ).toBe('OUTCOME_NOT_PERMITTED');
    expect(
      codeOf(() =>
        assertNoAutomaticEffect({ effect: 'sanction', initiatedBy: 'system' }),
      ),
    ).toBe('AUTOMATION_REFUSED');
  });

  it('BP-BLUEPRINT-0745-AC-001: Categories, history and model recommendations decide nothing automatically', () => {
    // Given a severe category, past allegations and a model recommendation,
    // When the case is processed, Then none applies any effect.
    const automated: ConductEffectInitiator[] = [
      'severity_category',
      'history',
      'model',
      'system',
    ];
    for (const effect of CONDUCT_EFFECTS) {
      for (const initiatedBy of automated) {
        expect(
          codeOf(() =>
            assertNoAutomaticEffect({
              effect,
              initiatedBy,
              humanApprovalId: 'approval-1',
            }),
          ),
        ).toBe('AUTOMATION_REFUSED');
      }
      // A human without an approval reference is refused too.
      expect(
        codeOf(() => assertNoAutomaticEffect({ effect, initiatedBy: 'human' })),
      ).toBe('AUTOMATION_REFUSED');
    }
    expect(CONDUCT_EFFECTS).toEqual(
      expect.arrayContaining([
        'expel',
        'suspend',
        'fine',
        'grade_change',
        'police_notification',
        'guilt_finding',
      ]),
    );

    // And an approved proposal stays explainable, bias-screened on its sources
    // and visible only to entitled reviewers; it decides nothing. (Recording a
    // contest against a proposal is not implemented.)
    const proposal = buildDecisionSupportProposal({
      explanation: 'Similar documented incidents were resolved by mediation.',
      sourceFields: ['incident_category', 'prior_allegation_count'],
      severityCategory: 'severe',
      priorAllegationCount: 3,
      modelRecommendation: { effect: 'expel', score: 0.97 },
    });
    expect(proposal).toEqual({
      kind: 'decision_support',
      decides: false,
      automatic: false,
      explanation: 'Similar documented incidents were resolved by mediation.',
      sourceFields: ['incident_category', 'prior_allegation_count'],
      recommendedEffect: 'expel',
      visibleTo: 'entitled_reviewers',
      biasEvaluation: {
        method: 'protected_source_screen',
        screenedSources: ['incident_category', 'prior_allegation_count'],
        excludedCategories: [
          'disability',
          'safeguarding',
          'counseling',
          'health',
          'transport',
        ],
        passed: true,
      },
    });
    expect(
      codeOf(() =>
        buildDecisionSupportProposal({ explanation: ' ', sourceFields: ['x'] }),
      ),
    ).toBe('AUTOMATION_REFUSED');
    expect(
      codeOf(() =>
        buildDecisionSupportProposal({ explanation: 'x', sourceFields: [] }),
      ),
    ).toBe('AUTOMATION_REFUSED');

    // And disability and safeguarding context is not replaced by labels.
    expect(
      codeOf(() =>
        buildDecisionSupportProposal({
          explanation: 'x',
          sourceFields: ['dangerousness_label'],
        }),
      ),
    ).toBe('DANGEROUSNESS_LABEL_DENIED');
    expect(
      codeOf(() =>
        buildDecisionSupportProposal({
          explanation: 'x',
          sourceFields: ['disability_status'],
        }),
      ),
    ).toBe('PROTECTED_SOURCE_DENIED');
    expect(
      codeOf(() => assertNoDangerousnessLabel(['conduct', 'health'])),
    ).toBe('DANGEROUSNESS_LABEL_DENIED');
  });

  it('BP-BLUEPRINT-0746-AC-001: Local custom cannot bypass rights or force restorative practice', () => {
    // Given a request invoking local custom to bypass each protected right,
    // Then current competent policy governs and the bypass is refused.
    for (const protectedRight of [
      'disability_accommodation',
      'safe_advocacy',
      'safeguarding_escalation',
    ]) {
      expect(
        codeOf(() =>
          assertRightsGovern({ protectedRight, invokedLocalCustom: true }),
        ),
      ).toBe('LOCAL_CUSTOM_BYPASS');
      expect(
        codeOf(() =>
          assertRightsGovern({ protectedRight, invokedLocalCustom: false }),
        ),
      ).toBeNull();
    }
    // From recorded facts: no competent policy in force, or a skipped right.
    for (const facts of [
      { competentPolicyInForce: false },
      { accommodationProvided: false },
      { advocatePresent: false },
      { safeguardingResponded: false },
    ]) {
      expect(codeOf(() => assertRightsFactsGovern(rightsFacts(facts)))).toBe(
        'LOCAL_CUSTOM_BYPASS',
      );
    }
    expect(codeOf(() => assertRightsFactsGovern(rightsFacts()))).toBeNull();

    // When a learner is asked to join a restorative process, participation
    // cannot be coerced and declining is not penalised.
    expect(
      codeOf(() =>
        assertRestorativeVoluntary({
          participation: 'required',
          restorativeOptionAvailable: true,
          declinedPreviously: false,
          retaliatedAfterDecline: false,
        }),
      ),
    ).toBe('RESTORATIVE_COERCED');
    expect(
      codeOf(() =>
        assertRestorativeVoluntary({
          participation: 'voluntary',
          restorativeOptionAvailable: true,
          declinedPreviously: true,
          retaliatedAfterDecline: true,
        }),
      ),
    ).toBe('RETALIATION');
    expect(
      codeOf(() =>
        assertRestorativeVoluntary({
          participation: 'voluntary',
          restorativeOptionAvailable: true,
          declinedPreviously: true,
          retaliatedAfterDecline: false,
        }),
      ),
    ).toBeNull();
    // An imposed (sanction/outcome) restorative process is coerced.
    expect(
      codeOf(() =>
        assertNoImposedRestorative(['detention', 'Restorative circle']),
      ),
    ).toBe('RESTORATIVE_COERCED');
    expect(codeOf(() => assertNoImposedRestorative(['detention']))).toBeNull();
  });

  it('BP-BLUEPRINT-0747-AC-001: Offline drafts are encrypted and never replace emergency response', () => {
    // Given a reporter in immediate danger, the triage routes urgent manual
    // or emergency response (sync is never the protection).
    expect(triageIntake({ immediateDanger: true }).manualResponseRequired).toBe(
      true,
    );

    // When drafts saved offline are validated on reconnect, the answer is
    // truthful: nothing is submitted by validation, every item gets its own
    // result, and a replayed intent in the same batch is flagged.
    const service = new ConductOfflineDraftService();
    const dto = {
      items: [
        {
          intent_id: 'A1B2C3D4-0000-4000-8000-000000000001',
          narrative: 'Draft written offline.',
          occurredAt: '2026-11-20T08:00:00.000Z',
          reportedAt: '2026-11-20T08:30:00.000Z',
        },
        {
          intent_id: 'a1b2c3d4-0000-4000-8000-000000000001',
          narrative: '   ',
          occurredAt: '2026-11-20T09:00:00.000Z',
          reportedAt: '2026-11-20T08:30:00.000Z',
        },
        {
          intent_id: 'a1b2c3d4-0000-4000-8000-000000000002',
          narrative: 'Clock far ahead.',
          occurredAt: '2026-11-20T08:00:00.000Z',
          reportedAt: '2026-11-21T08:00:00.000Z',
        },
      ],
    } as unknown as ConductOfflineDraftValidateDto;
    const result = service.validate(dto, NOW);
    expect(result.submitted).toBe(false);
    expect(result.results).toEqual([
      {
        intent_id: 'A1B2C3D4-0000-4000-8000-000000000001',
        valid: false,
        issues: ['DUPLICATE_INTENT_IN_BATCH'],
      },
      {
        intent_id: 'a1b2c3d4-0000-4000-8000-000000000001',
        valid: false,
        issues: [
          'NARRATIVE_BLANK',
          'OCCURRED_AFTER_REPORTED',
          'DUPLICATE_INTENT_IN_BATCH',
        ],
      },
      {
        intent_id: 'a1b2c3d4-0000-4000-8000-000000000002',
        valid: false,
        issues: ['REPORTED_IN_FUTURE'],
      },
    ]);
    // Validation discloses no learner, school or case data in its answer.
    expect(JSON.stringify(result)).not.toMatch(/Draft written offline/);

    // Protected reports never leak across principal, tenant or school
    // partitions: a grant of another principal, tenant or leaf yields nothing.
    for (const other of [
      { principalId: 'principal-2' },
      { tenantId: OTHER_TENANT },
      { organizationId: OTHER_SCHOOL },
    ]) {
      expect(
        resolvePartitionAccess({
          principalId: 'principal-1',
          tenantId: TENANT,
          organizationId: SCHOOL,
          requested: ['allegation'],
          grants: [grant('allegation', other)],
          at: NOW,
        }).granted,
      ).toEqual([]);
    }
  });

  it('BP-BLUEPRINT-0748-AC-001: The due-process chain is verified end to end before activation', async () => {
    // A closed case alone does not satisfy acceptance: every matrix row below
    // must deny the unfair action with a signalled code.
    const matrix: Array<[string, () => unknown, string]> = [
      // Access and conflict
      [
        'cross-school partition',
        () => {
          const d = resolvePartitionAccess({
            principalId: 'principal-1',
            tenantId: TENANT,
            organizationId: OTHER_SCHOOL,
            requested: ['witness'],
            grants: [grant('witness')],
            at: NOW,
          });
          if (d.granted.length > 0) throw new Error('cross-school leak');
          throw new ConductGateError('PURPOSE_NOT_GRANTED', 'denied');
        },
        'PURPOSE_NOT_GRANTED',
      ],
      [
        'stale role on panel',
        () =>
          decideAllegations(
            hearingInput({
              panel: [{ memberId: 'p', conflicted: false, current: false }],
            }),
          ),
        'PANEL_CONFLICT',
      ],
      [
        'conflicted panel',
        () =>
          decideAllegations(
            hearingInput({
              panel: [{ memberId: 'p', conflicted: true, current: true }],
            }),
          ),
        'PANEL_CONFLICT',
      ],
      [
        'evidence tamper',
        () =>
          assertEvidenceDisclosable({
            purposeGranted: true,
            chain: custodyChain().map((e) => ({ ...e, custodianId: 'x' })),
            presentedDigest: 'sha256-original',
          }),
        'CUSTODY_BROKEN',
      ],
      [
        'out-of-purpose disclosure',
        () =>
          assertEvidenceDisclosable({
            purposeGranted: false,
            chain: custodyChain(),
            presentedDigest: 'sha256-original',
          }),
        'PURPOSE_NOT_GRANTED',
      ],
      // Intake and protection
      [
        'criminal label at intake',
        () => buildIntakeProvenance(intakeInput({ label: 'criminal' })),
        'LABEL_DENIED',
      ],
      [
        'emergency authority misuse',
        () =>
          assertProtectiveMeasure({
            id: 'm',
            action: 'expulsion',
            safetyAuthorityId: 'safety-1',
            createdAt: '2026-11-20T08:00:00.000Z',
            reviewBy: '2026-11-21T08:00:00.000Z',
            expiresAt: '2026-11-22T08:00:00.000Z',
          }),
        'PROTECTIVE_MEASURE_INVALID',
      ],
      [
        'dismissed allegation sanctioned',
        () =>
          assertExecutionAllowed(
            executionContext({
              finding: { id: 'finding-1', status: 'dismissed' },
            }),
          ),
        'FINDING_NOT_VALID',
      ],
      // Fair process
      [
        'withheld accessible notice',
        () =>
          assertFairProcessForFinding(fairFacts({ accessibleNotice: false })),
        'NOTICE_MISSING',
      ],
      [
        'advocate unavailable',
        () =>
          assertFairProcessForFinding(fairFacts({ advocatePresent: false })),
        'ADVOCATE_UNAVAILABLE',
      ],
      [
        'policy changed and expired',
        () =>
          assertPolicyCoversDecision(
            policyVersion({ effectiveUntil: '2026-11-01T00:00:00.000Z' }),
            NOW,
          ),
        'POLICY_EXPIRED',
      ],
      [
        'execution on overturned finding',
        () =>
          assertExecutionAllowed(
            executionContext({
              finding: { id: 'finding-1', status: 'overturned' },
            }),
          ),
        'FINDING_OVERTURNED',
      ],
      // Retention and disclosure
      [
        'lawful hold',
        () => assertNotHeld('item-held', new Set(['item-held'])),
        'RETENTION_HELD',
      ],
      [
        'aggregate threshold missing',
        () => suppressSmallCells([{ label: 'x', count: 1 }], undefined),
        'POLICY_MISSING',
      ],
      [
        'conduct export',
        () => projectConductForExport(record()),
        'EXPORT_DENIED',
      ],
    ];
    for (const [probe, gate, code] of matrix) {
      expect([probe, codeOf(gate)]).toEqual([probe, code]);
    }

    // Sealing denies ordinary access without deletion.
    const [sealed] = executeRetentionPlan(
      {
        id: 'plan',
        approvedBy: 'officer',
        legalBasisRef: 'basis',
        steps: [{ copy: 'evidence', action: 'seal', itemId: 'item' }],
      },
      new Set(),
    );
    expect(sealed).toMatchObject({
      state: 'sealed',
      ordinaryReadAllowed: false,
    });

    // Replay gives one attributable intake.
    expect(intakeRequestDigest({ a: 1, b: 2 })).toBe(
      intakeRequestDigest({ b: 2, a: 1 }),
    );

    // Preservation: correction appends and keeps the original + exculpatory.
    const chain = custodyChain();
    const corrected = appendCustodyEvent(chain, {
      kind: 'correction_appended',
      objectDigest: 'sha256-corrected',
      custodianId: 'custodian-2',
    });
    expect(corrected.slice(0, chain.length)).toEqual(chain);
    expect(verifyCustodyChain(corrected).ok).toBe(true);

    // Reassignment proceeds only under current independent authority.
    const reader = conflictReader([
      {
        tenant_id: TENANT,
        behavior_incident_id: 'case-1',
        person_user_id: 'reviewer-2',
        role: 'decision_maker',
        conflict_declared: false,
      },
    ]);
    expect(
      await conflictCode(
        assertConflictCleared(
          reader,
          TENANT,
          'case-1',
          'reviewer-1',
          'decision_maker',
        ),
      ),
    ).toBe('CONFLICT_UNDECLARED');
    expect(
      await conflictCode(
        assertConflictCleared(
          reader,
          TENANT,
          'case-1',
          'reviewer-2',
          'decision_maker',
        ),
      ),
    ).toBeNull();

    // Offline and device: validation submits nothing and invents nothing.
    const offline = new ConductOfflineDraftService().validate(
      {
        items: [
          {
            intent_id: 'a1b2c3d4-0000-4000-8000-000000000009',
            narrative: 'Draft.',
            occurredAt: '2026-11-20T08:00:00.000Z',
            reportedAt: '2026-11-20T08:30:00.000Z',
          },
        ],
      } as unknown as ConductOfflineDraftValidateDto,
      NOW,
    );
    expect(offline).toEqual({
      results: [
        {
          intent_id: 'a1b2c3d4-0000-4000-8000-000000000009',
          valid: true,
          issues: [],
        },
      ],
      submitted: false,
    });
  });
});
