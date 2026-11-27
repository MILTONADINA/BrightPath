import { ServiceUnavailableException, ValidationPipe } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsLeadPublicController } from './admissions-lead-public.controller';
import { AdmissionsLeadSubmitDto } from './dto/admissions-lead-submit.dto';
import {
  LEAD_PURPOSE,
  LEAD_SCHOOL,
  LEAD_TENANT,
  leadHarness,
  publishedPolicy,
} from './testing/admissions-lead.spec-helper';

// BP-LEAD-CAPTURE-001 (FR-013, features/feature-04-admissions.md). The public intake
// service runs for real against a Prisma double that keeps the migration's unique
// digest rule and rolls back a failed transaction. Every refusal is one generic
// error; a duplicate and a new lead answer the same acknowledgement.

const ACK = { accepted: true };

function submission(over: Partial<AdmissionsLeadSubmitDto> = {}) {
  return Object.assign(new AdmissionsLeadSubmitDto(), {
    purpose: LEAD_PURPOSE,
    channel: 'EMAIL',
    contact_name: 'Amina Visitor',
    contact_value: 'amina@example.test',
    notice_version: 'notice-1',
    declares_adult_submitter: true,
    ...over,
  });
}

async function refusal(promise: Promise<unknown>): Promise<DomainException> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(DomainException);
  return error as DomainException;
}

describe('BP-LEAD-CAPTURE-001 (FR-013) public lead intake', () => {
  it('retains one PENDING_FOLLOW_UP lead with its audit and outbox fact and no follow-up outcome', async () => {
    const h = await leadHarness();

    await expect(h.intake.submit(submission())).resolves.toEqual(ACK);

    expect(h.tables.admission_leads).toHaveLength(1);
    expect(h.tables.admission_leads[0]).toMatchObject({
      tenant_id: LEAD_TENANT,
      organization_id: LEAD_SCHOOL,
      purpose: LEAD_PURPOSE,
      lead_state: 'PENDING_FOLLOW_UP',
      policy_version: 1,
    });
    expect(h.tables.admission_lead_followups).toHaveLength(0);
    expect(h.audit.logAwait).toHaveBeenCalledTimes(1);
    expect(h.outbox.all().map((row) => row.event_type)).toEqual([
      'ADMISSION_LEAD_RECEIVED',
    ]);
    expect(h.outbox.all()[0]).toMatchObject({ delivery_state: 'PENDING' });
  });

  it('answers a duplicate exactly like a new lead and keeps one lead', async () => {
    const h = await leadHarness();
    const first = await h.intake.submit(submission());
    const second = await h.intake.submit(
      submission({ contact_value: '  AMINA@example.test ' }),
    );

    expect(second).toEqual(first);
    expect(h.tables.admission_leads).toHaveLength(1);
    expect(h.outbox.all()).toHaveLength(1);
  });

  it('keeps one lead when a lost response makes the visitor retry', async () => {
    const h = await leadHarness();
    await h.intake.submit(submission());
    await h.intake.submit(submission());
    await h.intake.submit(submission());

    expect(h.tables.admission_leads).toHaveLength(1);
  });

  it('refuses, with one generic error and nothing stored, a minor declaration', async () => {
    const h = await leadHarness();
    const error = await refusal(
      h.intake.submit(submission({ declares_adult_submitter: false })),
    );

    expect(error.code).toBe(ErrorCode.ADMISSIONS_LEAD_NOT_ACCEPTED);
    expect(h.tables.admission_leads).toHaveLength(0);
  });

  it.each<[string, Partial<AdmissionsLeadSubmitDto>]>([
    ['a malformed email', { contact_value: 'not-an-email' }],
    ['a malformed phone number', { channel: 'PHONE', contact_value: '12' }],
    ['markup in the name', { contact_name: '<script>alert(1)</script>' }],
    ['a control character in the name', { contact_name: 'Amina\u0000' }],
    ['a channel the policy does not allow', { channel: 'WHATSAPP' }],
    ['a stale or unknown notice version', { notice_version: 'notice-0' }],
    ['a purpose the policy does not publish', { purpose: 'OTHER_PURPOSE' }],
  ])(
    'refuses %s with the same generic error and stores nothing',
    async (_n, over) => {
      const h = await leadHarness();
      const error = await refusal(h.intake.submit(submission(over)));

      expect(error.code).toBe(ErrorCode.ADMISSIONS_LEAD_NOT_ACCEPTED);
      expect(h.tables.admission_leads).toHaveLength(0);
      expect(h.outbox.all()).toHaveLength(0);
    },
  );

  it('refuses with no policy published (no default) and with no approved school mapping', async () => {
    const noPolicy = await leadHarness({ policies: [] });
    const unmapped = await leadHarness({ target: null });

    expect((await refusal(noPolicy.intake.submit(submission()))).code).toBe(
      ErrorCode.ADMISSIONS_LEAD_NOT_ACCEPTED,
    );
    expect((await refusal(unmapped.intake.submit(submission()))).code).toBe(
      ErrorCode.ADMISSIONS_LEAD_NOT_ACCEPTED,
    );
    expect(noPolicy.tables.admission_leads).toHaveLength(0);
    expect(unmapped.tables.admission_leads).toHaveLength(0);
  });

  it('answers 429 when the school-wide abuse ceiling is spent, before reading any policy', async () => {
    const h = await leadHarness({
      rateAllowed: (id) => !id.startsWith('admissions-lead:school:'),
    });
    const error = await refusal(h.intake.submit(submission()));

    expect(error.code).toBe(ErrorCode.ADMISSIONS_LEAD_ABUSE_BUDGET_EXCEEDED);
    expect(h.tables.admission_leads).toHaveLength(0);
  });

  it('acknowledges but stores nothing when one contact exhausts its daily budget', async () => {
    const h = await leadHarness({
      rateAllowed: (id) => !id.startsWith('admissions-lead:contact:'),
    });

    await expect(h.intake.submit(submission())).resolves.toEqual(ACK);
    expect(h.tables.admission_leads).toHaveLength(0);
  });

  it('keys the contact budget by digest, never by the raw contact value', async () => {
    const h = await leadHarness();
    await h.intake.submit(submission());

    const identifiers = h.limits.check.mock.calls.map((call: unknown[]) =>
      String(call[0]),
    );
    expect(identifiers.length).toBe(2);
    for (const identifier of identifiers) {
      expect(identifier).not.toContain('amina');
    }
  });

  it('refuses when the school inbox holds its policy ceiling of pending leads', async () => {
    const h = await leadHarness({
      policies: [publishedPolicy({ max_pending_leads: 1 })],
    });
    await h.intake.submit(submission());

    const error = await refusal(
      h.intake.submit(submission({ contact_value: 'other@example.test' })),
    );
    expect(error.code).toBe(ErrorCode.ADMISSIONS_LEAD_NOT_ACCEPTED);
    expect(h.tables.admission_leads).toHaveLength(1);
  });

  it('stores no lead when the audit fact cannot be written (state, audit and outbox move together)', async () => {
    const h = await leadHarness({ auditFails: true });

    await expect(h.intake.submit(submission())).rejects.toThrow(
      'audit unavailable',
    );
    expect(h.tables.admission_leads).toHaveLength(0);
    expect(h.outbox.all()).toHaveLength(0);
  });

  it('fails closed, storing nothing, when the counter store is unavailable', async () => {
    const h = await leadHarness();
    h.limits.check.mockRejectedValue(new ServiceUnavailableException());

    await expect(h.intake.submit(submission())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(h.tables.admission_leads).toHaveLength(0);
  });

  it('retains the lead with no follow-up outcome while no provider is involved (outage cannot discard it)', async () => {
    const h = await leadHarness();
    await h.intake.submit(submission());

    expect(h.tables.admission_leads).toHaveLength(1);
    expect(h.tables.admission_lead_followups).toHaveLength(0);
    expect(h.outbox.all()[0].delivery_state).toBe('PENDING');
  });

  it('creates no account, application or conversion, and no optional analytics event', async () => {
    const h = await leadHarness();
    await h.intake.submit(submission());

    expect(h.tables.admission_applications).toHaveLength(0);
    expect(h.tables.admission_lead_conversions).toHaveLength(0);
    expect(h.outbox.all().map((row) => row.event_type)).toEqual([
      'ADMISSION_LEAD_RECEIVED',
    ]);
    expect(h.analytics.emit).toHaveBeenCalledWith('admissions.lead_received');
  });

  describe('request body', () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const body = {
      purpose: LEAD_PURPOSE,
      channel: 'EMAIL',
      contact_name: 'Amina Visitor',
      contact_value: 'amina@example.test',
      notice_version: 'notice-1',
      declares_adult_submitter: true,
    };
    const run = (value: object) =>
      pipe.transform(value, {
        type: 'body',
        metatype: AdmissionsLeadSubmitDto,
      });

    it('accepts the minimum fields', async () => {
      await expect(run(body)).resolves.toBeInstanceOf(AdmissionsLeadSubmitDto);
    });

    it.each([
      ['a tenant id', { tenant_id: LEAD_TENANT }],
      ['a school id', { organization_id: LEAD_SCHOOL }],
      ['an account password', { password: 'x' }],
      ['a marketing consent flag', { marketing_consent: true }],
      ['an oversized name', { contact_name: 'a'.repeat(121) }],
      ['an oversized contact value', { contact_value: 'a'.repeat(255) }],
    ])('rejects %s', async (_n, extra) => {
      await expect(run({ ...body, ...extra })).rejects.toBeDefined();
    });
  });

  it('gives the public route the spec abuse budget of 3 per hour', () => {
    const handler = AdmissionsLeadPublicController.prototype.submit;

    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(3);
    expect(Reflect.getMetadata('THROTTLER:TTLlong', handler)).toBe(3600000);
  });
});
