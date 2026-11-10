// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-002 (BP-BLUEPRINT-0494-AC-001).
import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  PagedSchoolQueryDto,
  RecordSourceClaimDto,
} from './dto/institution-model.dto';
import {
  SCHOOL,
  buildInstitutionModel,
  req,
  schoolCtx,
} from './institution-model.spec-fixture';

const claim = (
  intent: string,
  overrides: Partial<RecordSourceClaimDto> = {},
): RecordSourceClaimDto => ({
  organization_id: SCHOOL,
  intent_id: intent,
  claim_id: 'CLAIM-REG-001',
  source_class: 'sketch',
  source_trace: ['BLUEPRINT.md#chapter-19'],
  ...overrides,
});

const INTENT_A = '82000000-0000-4000-8000-00000000000a';
const INTENT_B = '82000000-0000-4000-8000-00000000000b';
const INTENT_C = '82000000-0000-4000-8000-00000000000c';

describe('FR-002 source classification and promotion refusal', () => {
  it('BP-BLUEPRINT-0494-AC-001: a sketch table cannot be labelled implemented; nothing is stored', async () => {
    const model = buildInstitutionModel();
    await expect(
      model.claims.recordClaim(
        schoolCtx,
        claim(INTENT_A, { requested_status: 'implemented' }),
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'INSTITUTION_MODEL.CLASSIFICATION.REFUSED',
        refusal: 'sketch_cannot_be_promoted',
      },
    });
    expect(model.rowsOf('institution_source_claims')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0494-AC-001: an example is never authority, even with evidence', async () => {
    const model = buildInstitutionModel();
    await expect(
      model.claims.recordClaim(
        schoolCtx,
        claim(INTENT_A, {
          source_class: 'example',
          requested_status: 'approved',
          matrix_evidence_ref: 'MATRIX-ROW-7',
        }),
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('BP-BLUEPRINT-0494-AC-001: a normative candidate cannot be promoted without matrix evidence', async () => {
    const model = buildInstitutionModel();
    await expect(
      model.claims.recordClaim(
        schoolCtx,
        claim(INTENT_A, {
          source_class: 'candidate',
          requested_status: 'approved',
        }),
      ),
    ).rejects.toMatchObject({
      response: { refusal: 'matrix_evidence_required' },
    });
    expect(model.rowsOf('institution_source_claims')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0494-AC-001: a normative claim promoted with matrix evidence is stored with its trace and an in-transaction audit', async () => {
    const model = buildInstitutionModel();
    const row = await model.claims.recordClaim(
      schoolCtx,
      claim(INTENT_A, {
        source_class: 'normative',
        requested_status: 'approved',
        matrix_evidence_ref: 'MATRIX-ROW-7',
      }),
    );
    expect(row).toMatchObject({
      source_trace: ['BLUEPRINT.md#chapter-19'],
      requested_status: 'approved',
      matrix_evidence_ref: 'MATRIX-ROW-7',
    });
    const audit = model.calls.find((c) => c.model === 'audit_logs');
    expect(audit).toMatchObject({ op: 'create', inTransaction: true });
    expect(audit?.where).toMatchObject({
      tenant_id: schoolCtx.tenantId,
      school_id: SCHOOL,
      action: 'institution_model.source_claim.recorded',
    });
  });

  it('BP-BLUEPRINT-0494-AC-001: a sketch stored without any promotion keeps its trace', async () => {
    const model = buildInstitutionModel();
    const row = await model.claims.recordClaim(schoolCtx, claim(INTENT_A));
    expect(row).toMatchObject({
      source_class: 'sketch',
      source_trace: ['BLUEPRINT.md#chapter-19'],
      requested_status: null,
    });
  });

  it('BP-BLUEPRINT-0494-AC-001: a retried intent returns the committed claim; a different payload is a conflict', async () => {
    const model = buildInstitutionModel();
    const first = await model.claims.recordClaim(schoolCtx, claim(INTENT_A));
    const again = await model.claims.recordClaim(schoolCtx, claim(INTENT_A));
    expect(again.id).toBe(first.id);
    await expect(
      model.claims.recordClaim(
        schoolCtx,
        claim(INTENT_A, { source_class: 'normative' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(model.rowsOf('institution_source_claims')).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0494-AC-001: replay re-runs the verdict over stored claims and lists only the refused ones', async () => {
    const model = buildInstitutionModel();
    await model.claims.recordClaim(schoolCtx, claim(INTENT_A));
    await model.claims.recordClaim(
      schoolCtx,
      claim(INTENT_B, {
        claim_id: 'CLAIM-REG-002',
        source_class: 'normative',
        requested_status: 'approved',
        matrix_evidence_ref: 'MATRIX-ROW-8',
      }),
    );
    // A stored promotion whose evidence is absent no longer satisfies the rule.
    model.rowsOf('institution_source_claims').push({
      id: 'stale-1',
      _seq: 999,
      tenant_id: schoolCtx.tenantId,
      organization_id: SCHOOL,
      claim_id: 'CLAIM-REG-003',
      source_class: 'candidate',
      source_trace: ['BLUEPRINT.md#chapter-20'],
      requested_status: 'approved',
      matrix_evidence_ref: null,
      created_at: new Date(),
    });

    const report = await model.claims.replay(schoolCtx, 50, 1);
    expect(report.scanned).toBe(3);
    expect(report.refusals).toEqual([
      {
        claim_id: 'CLAIM-REG-003',
        refusal: 'matrix_evidence_required',
        source_class: 'candidate',
      },
    ]);
  });

  it('BP-BLUEPRINT-0494-AC-001: replay pages are capped at 100 by the route DTO', async () => {
    const tooMany = await validate(
      plainToInstance(PagedSchoolQueryDto, {
        organization_id: SCHOOL,
        limit: 101,
      }),
    );
    expect(tooMany.map((e) => e.property)).toContain('limit');
  });

  it('BP-BLUEPRINT-0494-AC-001: the POST route stores through the same service and the replay route reads it', async () => {
    const model = buildInstitutionModel();
    const created = await model.controller.recordClaim(req, claim(INTENT_C));
    expect(created).toMatchObject({ claim_id: 'CLAIM-REG-001' });
    await expect(
      model.controller.replayClaims(req, {
        organization_id: SCHOOL,
        limit: 100,
        page: 1,
      }),
    ).resolves.toMatchObject({ scanned: 1, refusals: [] });
  });
});
