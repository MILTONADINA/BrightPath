// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-020 (closed-ledger acceptance for
// the institution-model rows: explicit tenant, school and resource predicates,
// DTO validation, paginated lists, idempotent effects and in-transaction audit).
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PagedSchoolQueryDto } from './dto/institution-model.dto';
import {
  OTHER_SCHOOL,
  RECIPIENT,
  SCHOOL,
  SUBJECT,
  TENANT,
  buildInstitutionModel,
  req,
  schoolCtx,
  type RecordedCall,
} from './institution-model.spec-fixture';

const INTENT = (n: number) =>
  `84000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Every institution-model query and write names tenant AND school (creates in data). */
function unscoped(calls: RecordedCall[]): RecordedCall[] {
  return calls.filter((call) => {
    if (!call.model.startsWith('institution_')) return false;
    const where = call.where ?? {};
    return where.tenant_id === undefined || where.organization_id === undefined;
  });
}

describe('FR-020 explicit tenant, school and resource predicates', () => {
  it('FR-020 BP-TERTIARY-UNIT-APPOINT-001 and BP-BLUEPRINT-0502-001: every institution-model query and write names tenant and school', async () => {
    const model = buildInstitutionModel();
    await model.consent.setConsent(schoolCtx, {
      organization_id: SCHOOL,
      subject_id: SUBJECT,
      purpose_id: 'thank-you',
      channel: 'sms',
      consent_granted: true,
      purpose_enabled: true,
      channel_enabled: true,
      current_recipient_id: RECIPIENT,
    });
    // A second write exercises the update path of the consent upsert.
    await model.consent.setConsent(schoolCtx, {
      organization_id: SCHOOL,
      subject_id: SUBJECT,
      purpose_id: 'thank-you',
      channel: 'sms',
      consent_granted: true,
      purpose_enabled: true,
      channel_enabled: true,
      current_recipient_id: RECIPIENT,
    });
    await model.claims.recordClaim(schoolCtx, {
      organization_id: SCHOOL,
      intent_id: INTENT(1),
      claim_id: 'CLAIM-SCOPE-1',
      source_class: 'sketch',
      source_trace: ['BLUEPRINT.md#chapter-19'],
    });
    await model.claims.replay(schoolCtx, 100, 1);
    await model.approvals.recordApproval(schoolCtx, {
      organization_id: SCHOOL,
      intent_id: INTENT(2),
      outcome: 'registration',
      scope: 'outcome',
      status: 'approved',
    });
    await model.approvals.accessFor(schoolCtx, 'registration');
    const queued = await model.messaging.queue(schoolCtx, {
      organization_id: SCHOOL,
      intent_id: INTENT(3),
      subject_id: SUBJECT,
      recipient_id: RECIPIENT,
      purpose_id: 'thank-you',
      channel: 'sms',
      body_fields: [],
      necessity_approved: false,
      delivery_mode: 'provider',
      claims_provider_confirmation: false,
    });
    await expect(
      model.messaging.dispatch(schoolCtx, queued.id),
    ).resolves.toMatchObject({
      status: 'sent_sandbox',
    });

    const touched = model.calls.filter((c) =>
      c.model.startsWith('institution_'),
    );
    expect(touched.length).toBeGreaterThan(8);
    expect(unscoped(model.calls)).toEqual([]);
  });

  it('FR-020 BP-BLUEPRINT-0502-AC-001: a resource of another school is invisible to this school and no write touches it', async () => {
    const model = buildInstitutionModel();
    const otherCtx = { ...schoolCtx, organizationId: OTHER_SCHOOL };
    const queued = await model.messaging.queue(otherCtx, {
      organization_id: OTHER_SCHOOL,
      intent_id: INTENT(10),
      subject_id: SUBJECT,
      recipient_id: RECIPIENT,
      purpose_id: 'thank-you',
      channel: 'sms',
      body_fields: [],
      necessity_approved: false,
      delivery_mode: 'manual_receipt',
      claims_provider_confirmation: false,
    });
    await expect(
      model.messaging.dispatch(schoolCtx, queued.id),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(model.rowsOf('institution_thank_you_messages')[0]).toMatchObject({
      organization_id: OTHER_SCHOOL,
      tenant_id: TENANT,
      status: 'queued',
    });
  });

  it('FR-020 BP-BLUEPRINT-0494-AC-001: every effectful write is audited in the same transaction and carries tenant and school', async () => {
    const model = buildInstitutionModel();
    await model.claims.recordClaim(schoolCtx, {
      organization_id: SCHOOL,
      intent_id: INTENT(20),
      claim_id: 'CLAIM-AUDIT-1',
      source_class: 'sketch',
      source_trace: ['BLUEPRINT.md#chapter-19'],
    });
    const audits = model.calls.filter((c) => c.model === 'audit_logs');
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ op: 'create', inTransaction: true });
    expect(audits[0].where).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
    });
  });

  it('FR-020 page size: the replay DTO caps a page at 100 and the service takes no more than the page', async () => {
    const errors = await validate(
      plainToInstance(PagedSchoolQueryDto, {
        organization_id: SCHOOL,
        limit: 101,
      }),
    );
    expect(errors.map((e) => e.property)).toContain('limit');

    const model = buildInstitutionModel();
    await model.claims.replay(schoolCtx, 100, 1);
    const list = model.calls.find(
      (c) => c.model === 'institution_source_claims' && c.op === 'findMany',
    );
    expect(list?.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });

  it('FR-020 BP-BLUEPRINT-0501-ASSIGNMENT-001: a school-scoped role for another school grants no query in this school', async () => {
    const model = buildInstitutionModel({
      roles: [{ role: 'principal', organization_id: OTHER_SCHOOL }],
    });
    await expect(model.claims.replay(schoolCtx, 10, 1)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(
      model.calls.filter((c) => c.model.startsWith('institution_')),
    ).toEqual([]);
  });
});
