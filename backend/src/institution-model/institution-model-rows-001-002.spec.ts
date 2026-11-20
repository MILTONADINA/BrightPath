// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-001 and FR-002.
import {
  RecordOutcomeApprovalDto,
  RecordSourceClaimDto,
} from './dto/institution-model.dto';
import {
  SCHOOL,
  buildInstitutionModel,
  schoolCtx,
} from './institution-model.spec-fixture';

const approval = (
  intent: string,
  outcome: RecordOutcomeApprovalDto['outcome'],
): RecordOutcomeApprovalDto => ({
  organization_id: SCHOOL,
  intent_id: intent,
  outcome,
  scope: 'outcome',
  status: 'approved',
});

const claim = (
  intent: string,
  o: Partial<RecordSourceClaimDto>,
): RecordSourceClaimDto => ({
  organization_id: SCHOOL,
  intent_id: intent,
  claim_id: 'CLAIM-ROW-001',
  source_class: 'sketch',
  source_trace: ['BLUEPRINT.md#row-trace'],
  ...o,
});

describe('feature 62 rows FR-001 and FR-002', () => {
  it('BP-BLUEPRINT-0493-001 FR-001: each outcome is approved on its own row; approving exams or transcript enables nothing else', async () => {
    const model = buildInstitutionModel();
    await model.approvals.recordApproval(
      schoolCtx,
      approval('91000000-0000-4000-8000-000000000001', 'exams'),
    );
    await model.approvals.recordApproval(
      schoolCtx,
      approval('91000000-0000-4000-8000-000000000002', 'transcript'),
    );
    const verdicts: Record<string, boolean> = {};
    for (const o of [
      'registration',
      'exams',
      'transcript',
      'research',
      'tvet_competency',
    ] as const) {
      verdicts[o] = (await model.approvals.accessFor(schoolCtx, o)).allowed;
    }
    expect(verdicts).toEqual({
      registration: false,
      exams: true,
      transcript: true,
      research: false,
      tvet_competency: false,
    });
    expect(model.rowsOf('institution_outcome_approvals')).toHaveLength(2);
  });

  it('BP-BLUEPRINT-0494-001 FR-002: promoting a sketch to implemented or a candidate to approved without evidence is refused and stores nothing', async () => {
    const model = buildInstitutionModel();
    await expect(
      model.claims.recordClaim(
        schoolCtx,
        claim('92000000-0000-4000-8000-000000000001', {
          requested_status: 'implemented',
        }),
      ),
    ).rejects.toMatchObject({
      response: { refusal: 'sketch_cannot_be_promoted' },
    });
    await expect(
      model.claims.recordClaim(
        schoolCtx,
        claim('92000000-0000-4000-8000-000000000002', {
          source_class: 'candidate',
          requested_status: 'approved',
        }),
      ),
    ).rejects.toMatchObject({
      response: { refusal: 'matrix_evidence_required' },
    });
    expect(model.rowsOf('institution_source_claims')).toHaveLength(0);

    const kept = await model.claims.recordClaim(
      schoolCtx,
      claim('92000000-0000-4000-8000-000000000003', {
        source_class: 'example',
      }),
    );
    expect(kept.source_trace).toEqual(['BLUEPRINT.md#row-trace']);
    expect(kept.source_class).toBe('example');
  });
});
