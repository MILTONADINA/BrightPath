// BPB-RESEARCH-SUPERVISION FR-005 / FR-006 / US-77.3 - reasoned, minimal, appealable review.
import {
  evaluatePanelDecision,
  feedbackForAudience,
  recordCorrection,
  type PanelDecisionInput,
} from './research-review.helper';

const base: PanelDecisionInput = {
  decision: 'require_revision',
  projectId: 'project-1',
  examinedVersion: 2,
  currentVersion: 2,
  panelMemberId: 'panel-1',
  panelAuthorityActive: true,
  panelAuthorityProjectId: 'project-1',
  reasons: ['Sampling frame is not described.'],
  declaredConflictPersonIds: [],
  detectedRelatedPersonIds: [],
  studentId: 'student-1',
  supervisorId: 'staff-7',
};

describe('research supervision FR-005 panel review decisions', () => {
  it('FR-005 binds a valid decision to the exact examined version and leaves an appeal open for a refusal', () => {
    expect(evaluatePanelDecision(base)).toEqual({
      ok: true,
      appealState: 'open',
    });
    expect(
      evaluatePanelDecision({ ...base, decision: 'approve', reasons: [] }),
    ).toEqual({
      ok: true,
      appealState: 'not_applicable',
    });
  });

  it('FR-005 denies a panel action from a lapsed or other-project authority', () => {
    expect(
      evaluatePanelDecision({ ...base, panelAuthorityActive: false }),
    ).toEqual({
      ok: false,
      code: 'AUTHORITY_MISSING',
    });
    expect(
      evaluatePanelDecision({ ...base, panelAuthorityProjectId: 'project-2' }),
    ).toEqual({
      ok: false,
      code: 'AUTHORITY_MISSING',
    });
  });

  it('FR-005 denies a decision on a stale proposal version', () => {
    expect(
      evaluatePanelDecision({ ...base, examinedVersion: 1, currentVersion: 2 }),
    ).toEqual({
      ok: false,
      code: 'VERSION_CONFLICT',
    });
  });

  it('FR-005 denies an undisclosed conflict and a declared relationship to the student or supervisor', () => {
    expect(
      evaluatePanelDecision({ ...base, detectedRelatedPersonIds: ['staff-7'] }),
    ).toEqual({
      ok: false,
      code: 'CONFLICT_OF_INTEREST',
    });
    expect(
      evaluatePanelDecision({
        ...base,
        declaredConflictPersonIds: ['student-1'],
      }),
    ).toEqual({ ok: false, code: 'CONFLICT_OF_INTEREST' });
    // A relationship that is declared and not related to the project persons does not block.
    expect(
      evaluatePanelDecision({
        ...base,
        declaredConflictPersonIds: ['other-person'],
        detectedRelatedPersonIds: ['other-person'],
      }),
    ).toEqual({ ok: true, appealState: 'open' });
  });

  it('FR-006 and US-77.3 refuse a rejection or revision issued without reasons', () => {
    expect(
      evaluatePanelDecision({ ...base, decision: 'reject', reasons: ['   '] }),
    ).toEqual({
      ok: false,
      code: 'REASON_REQUIRED',
    });
  });
});

describe('research supervision FR-006 feedback audience and refusal reasons', () => {
  const feedback = {
    reasons: ['Ethics referral needed for interviews.'],
    internalNotes: 'Panel suspects prior publication; do not disclose.',
  };

  it('FR-006 returns feedback only to an authorised audience, with internal notes withheld', () => {
    const released = feedbackForAudience(
      ['student_self'],
      'student_self',
      feedback,
    );
    expect(released).toEqual({
      reasons: ['Ethics referral needed for interviews.'],
    });
    expect(JSON.stringify(released)).not.toContain('prior publication');
  });

  it('FR-006 denies feedback to an unauthorised audience', () => {
    expect(
      feedbackForAudience(['student_self'], 'registrar_scope', feedback),
    ).toBeNull();
  });
});

describe('research supervision US-77.3 correction keeps the original outcome', () => {
  it('US-77.3 records a correction beside the original outcome and implies no collection permission', () => {
    const original = { outcome: 'require_revision' };
    const result = recordCorrection(original, { outcome: 'approve' });
    expect(result.original).toBe(original);
    expect(result.original.outcome).toBe('require_revision');
    expect(result.impliesCollection).toBe(false);
  });
});
