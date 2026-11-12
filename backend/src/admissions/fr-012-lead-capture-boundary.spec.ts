import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ADMISSIONS_ROW_IDS,
  isAdmissionsRowAdmitted,
} from './admissions-release-profile';
import { AdmissionsLeadSubmitDto } from './dto/admissions-lead-submit.dto';
import {
  grantsByUser,
  LEAD_ID,
  LEAD_PURPOSE,
  LEAD_SCHOOL,
  LEAD_STAFF,
  LEAD_TENANT,
  leadHarness,
  seededLead,
} from './testing/admissions-lead.spec-helper';

// BP-LEAD-001 (FR-012, features/feature-04-admissions.md). Lead capture is a control
// prerequisite: it is not tenant registration, an account, marketing consent,
// product availability, a guaranteed response time or proof the institution exists.
// A visitor sends the minimum fields; the retained state and the follow-up outcome
// are different facts; with no approved lead policy nothing is accepted.

function submission() {
  return Object.assign(new AdmissionsLeadSubmitDto(), {
    purpose: LEAD_PURPOSE,
    channel: 'PHONE',
    contact_name: 'Amina Visitor',
    contact_value: '+254 700 000 001',
    notice_version: 'notice-1',
    declares_adult_submitter: true,
  });
}

describe('BP-LEAD-001 (FR-012) lead capture boundary', () => {
  it('stores only purpose, channel, name and contact, with the policy version, and nothing else about the visitor', async () => {
    const h = await leadHarness();
    await h.intake.submit(submission());

    const keys = Object.keys(h.tables.admission_leads[0]).sort();
    expect(keys).toEqual(
      [
        'channel',
        'contact_name',
        'contact_value',
        'created_at',
        'id',
        'intake_digest',
        'lead_state',
        'organization_id',
        'policy_id',
        'policy_version',
        'purpose',
        'received_at',
        'retention_expires_at',
        'state',
        'tenant_id',
      ].sort(),
    );
    expect(h.tables.admission_leads[0].contact_value).toBe('+254700000001');
  });

  it('is not a registration, an account, a consent, an application or an enrolment', async () => {
    const h = await leadHarness();
    await h.intake.submit(submission());

    expect(h.tables.admission_applications).toHaveLength(0);
    expect(h.tables.admission_lead_conversions).toHaveLength(0);
    expect(h.tables.admission_lead_followups).toHaveLength(0);
    expect(h.outbox.all().map((row) => row.event_type)).toEqual([
      'ADMISSION_LEAD_RECEIVED',
    ]);
  });

  it('keeps retention (a purpose-bound period from the policy) apart from the follow-up outcome', async () => {
    const h = await leadHarness();
    await h.intake.submit(submission());

    const lead = h.tables.admission_leads[0];
    const days =
      ((lead.retention_expires_at as Date).getTime() -
        (lead.received_at as Date).getTime()) /
      86_400_000;
    expect(days).toBe(30);
    expect(lead.lead_state).toBe('PENDING_FOLLOW_UP');
  });

  it('keeps the retained lead state distinct from the recorded follow-up outcome', async () => {
    const h = await leadHarness({
      leads: [seededLead()],
      grantSource: grantsByUser({ [LEAD_STAFF]: [LEAD_SCHOOL] }),
    });
    await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      Object.assign(
        {},
        {
          intent_id: 'intent-fr012-timeout-01',
          organization_id: LEAD_SCHOOL,
          purpose: LEAD_PURPOSE,
          channel: 'EMAIL',
          disposition: 'PROVIDER_TIMEOUT',
          assigned_owner_id: LEAD_STAFF,
        },
      ),
      LEAD_STAFF,
    );

    const page = await h.inbox.list(LEAD_TENANT, LEAD_STAFF, {
      organization_id: LEAD_SCHOOL,
    });
    expect(page.data[0].lead_state).toBe('PENDING_FOLLOW_UP');
    expect(page.data[0].latest_disposition).toBe('PROVIDER_TIMEOUT');
  });

  it('accepts nothing while no lead policy is published (a school-policy value with no default)', async () => {
    const h = await leadHarness({ policies: [] });
    const error = await h.intake.submit(submission()).then(
      () => undefined,
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ADMISSIONS_LEAD_NOT_ACCEPTED,
    );
    expect(h.tables.admission_leads).toHaveLength(0);
  });

  it('is a control prerequisite that the release profile never admits on its own', () => {
    expect(ADMISSIONS_ROW_IDS).toContain('BP-LEAD-CAPTURE-001');
    expect(isAdmissionsRowAdmitted('BP-LEAD-CAPTURE-001')).toBe(false);
    expect(isAdmissionsRowAdmitted('BP-LEAD-001')).toBe(false);
  });
});
