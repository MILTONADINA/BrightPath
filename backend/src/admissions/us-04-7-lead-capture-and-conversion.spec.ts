import { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { validate } from 'class-validator';
import {
  NoProductAnalyticsApproval,
  ProductAnalyticsGate,
} from '../analytics/product-analytics-gate';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsLeadPublicController } from './admissions-lead-public.controller';
import { AdmissionsLeadController } from './admissions-lead.controller';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { isAdmissionsRowAdmitted } from './admissions-release-profile';
import { AdmissionsLeadSubmitDto } from './dto/admissions-lead-submit.dto';
import {
  AdmissionsLeadConvertDto,
  AdmissionsLeadFollowUpDto,
} from './dto/admissions-lead-staff.dto';
import {
  grantsByUser,
  LEAD_ID,
  LEAD_OWNER,
  LEAD_PURPOSE,
  LEAD_SCHOOL,
  LEAD_STAFF,
  LEAD_TENANT,
  leadHarness,
  LeadRow,
  seededLead,
} from './testing/admissions-lead.spec-helper';

// US-04.7 (features/feature-04-admissions.md): a public visitor submits only the
// minimum fields for one approved purpose; abuse, duplicates, minors and outages
// end in one privacy-scoped lead or one generic refusal; a later conversion yields
// one application lineage with no account, guardian or payer link and no consent.
// The intake, follow-up and conversion services run for real over the shared
// in-memory double; only storage, audit, counters and analytics are stand-ins.

const ACK = { accepted: true };
const GRANTS = grantsByUser({
  [LEAD_STAFF]: [LEAD_SCHOOL],
  [LEAD_OWNER]: [LEAD_SCHOOL],
});

function submission(
  over: Partial<AdmissionsLeadSubmitDto> = {},
): AdmissionsLeadSubmitDto {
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

function attempt(
  intent: string,
  over: Partial<AdmissionsLeadFollowUpDto> = {},
): AdmissionsLeadFollowUpDto {
  return Object.assign(new AdmissionsLeadFollowUpDto(), {
    intent_id: intent,
    organization_id: LEAD_SCHOOL,
    purpose: LEAD_PURPOSE,
    channel: 'EMAIL',
    disposition: 'CONTACTED',
    assigned_owner_id: LEAD_OWNER,
    ...over,
  });
}

function convert(intent: string): AdmissionsLeadConvertDto {
  return Object.assign(new AdmissionsLeadConvertDto(), {
    intent_id: intent,
    organization_id: LEAD_SCHOOL,
  });
}

function approvedFollowUp(): LeadRow {
  return {
    id: 'followup-us047-approved',
    tenant_id: LEAD_TENANT,
    organization_id: LEAD_SCHOOL,
    lead_id: LEAD_ID,
    assigned_owner_id: LEAD_OWNER,
    recorded_by: LEAD_OWNER,
    purpose: LEAD_PURPOSE,
    channel: 'EMAIL',
    disposition: 'APPROVED_FOR_APPLICATION',
    intent_id: 'intent-us047-approved',
    created_at: new Date('2026-11-02T08:00:00Z'),
  };
}

async function failure(promise: Promise<unknown>): Promise<DomainException> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  if (!(error instanceof DomainException)) {
    throw new Error(`expected a DomainException, got ${String(error)}`);
  }
  return error;
}

/** Nothing a lead submission may create beyond the lead and its facts. */
function expectNoIdentityOrConsent(h: Awaited<ReturnType<typeof leadHarness>>) {
  expect(h.tables.admission_applications).toHaveLength(0);
  expect(h.tables.admission_lead_conversions).toHaveLength(0);
  expect(h.tables.admission_lead_followups).toHaveLength(0);
  for (const lead of h.tables.admission_leads) {
    for (const key of Object.keys(lead)) {
      expect(key).not.toMatch(/user|account|guardian|payer|consent|marketing/);
    }
  }
}

function releaseContext(
  controller: object,
  handler: (...args: never[]) => unknown,
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
}

function deniedRow(context: ExecutionContext): unknown {
  const guard = new AdmissionsReleaseGuard(new Reflector());
  try {
    guard.canActivate(context);
  } catch (error) {
    const denial = error as DomainException;
    expect(denial.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    return denial.details?.operation;
  }
  throw new Error('the release guard admitted an unapproved lead operation');
}

describe('US-04.7 Accept a purpose-specific public lead and convert it without implied identity', () => {
  it('BP-LEAD-CAPTURE-AC-001 (BP-LEAD-001): Lead control: malformed, malicious and oversized input yields a generic refusal without account creation or enumeration', async () => {
    // Oversized fields are refused by the DTO before the service runs.
    const oversized = await validate(
      submission({
        contact_name: 'n'.repeat(121),
        contact_value: `${'a'.repeat(250)}@x.io`,
        purpose: 'p'.repeat(81),
      }),
    );
    expect(oversized.map((e) => e.property).sort()).toEqual(
      ['contact_name', 'contact_value', 'purpose'].sort(),
    );
    const wrongShape = await validate(
      Object.assign(submission(), {
        channel: 'FAX',
        declares_adult_submitter: 'yes',
      }),
    );
    expect(wrongShape.map((e) => e.property).sort()).toEqual(
      ['channel', 'declares_adult_submitter'].sort(),
    );

    // Malformed or malicious values that pass the DTO shape are refused by the
    // service with the one generic refusal, and nothing is stored.
    const h = await leadHarness();
    const refusals = await Promise.all(
      [
        submission({ contact_name: '<script>alert(1)</script>' }),
        submission({ contact_name: 'Amina\u0000Visitor' }),
        submission({ contact_value: 'not-an-address' }),
        submission({ channel: 'PHONE', contact_value: '12' }),
        submission({ channel: 'SMS', contact_value: '+254700000001' }),
      ].map((body) => failure(h.intake.submit(body))),
    );
    expect(new Set(refusals.map((e) => `${e.code}|${e.message}`))).toEqual(
      new Set([
        `${ErrorCode.ADMISSIONS_LEAD_NOT_ACCEPTED}|The submission could not be accepted.`,
      ]),
    );
    expect(h.tables.admission_leads).toHaveLength(0);
    expect(h.audit.logAwait).not.toHaveBeenCalled();
    expect(h.outbox.all()).toHaveLength(0);
    expectNoIdentityOrConsent(h);
  });

  it('BP-LEAD-CAPTURE-AC-001 (BP-LEAD-CAPTURE-001): Lead capture: duplicate, bot/NAT abuse, minor, consent/basis, outage and lost response yield one privacy-scoped lead or a generic refusal', async () => {
    // Duplicate and lost-response retries: one lead, and the same body every time,
    // so a retry cannot reveal whether the contact was already known.
    const h = await leadHarness();
    const first = await h.intake.submit(submission());
    const retry = await h.intake.submit(submission());
    const sameContactOtherCase = await h.intake.submit(
      submission({ contact_value: '  AMINA@example.test ' }),
    );
    expect([first, retry, sameContactOtherCase]).toEqual([ACK, ACK, ACK]);
    expect(h.tables.admission_leads).toHaveLength(1);
    expect(h.tables.admission_leads[0]).toMatchObject({
      tenant_id: LEAD_TENANT,
      organization_id: LEAD_SCHOOL,
      purpose: LEAD_PURPOSE,
      channel: 'EMAIL',
      contact_value: 'amina@example.test',
      lead_state: 'PENDING_FOLLOW_UP',
    });
    expect(h.audit.logAwait).toHaveBeenCalledTimes(1);
    const [fact] = h.audit.logAwait.mock.calls[0] as [Record<string, unknown>];
    expect(fact.userId).toBeNull();
    expect(JSON.stringify([fact, h.outbox.all()])).not.toContain('amina');

    // Minor declaration, stale notice (consent/basis) and no published policy all
    // answer the identical generic refusal and store nothing.
    const causes = await Promise.all(
      [
        leadHarness().then((x) =>
          x.intake.submit(submission({ declares_adult_submitter: false })),
        ),
        leadHarness().then((x) =>
          x.intake.submit(submission({ notice_version: 'notice-0' })),
        ),
        leadHarness({ policies: [] }).then((x) =>
          x.intake.submit(submission()),
        ),
        leadHarness({ target: null }).then((x) =>
          x.intake.submit(submission()),
        ),
      ].map(failure),
    );
    expect(new Set(causes.map((e) => `${e.code}|${e.message}`)).size).toBe(1);
    expect(causes[0].code).toBe(ErrorCode.ADMISSIONS_LEAD_NOT_ACCEPTED);

    // Bot or shared-NAT burst: the school-wide ceiling answers one generic 429
    // and stores nothing; a single contact past its budget is acknowledged
    // exactly like a fresh lead and stores nothing new.
    const burst = await leadHarness({
      rateAllowed: (id) => !id.startsWith('admissions-lead:school:'),
    });
    const throttled = await failure(burst.intake.submit(submission()));
    expect(throttled.code).toBe(
      ErrorCode.ADMISSIONS_LEAD_ABUSE_BUDGET_EXCEEDED,
    );
    expect(burst.tables.admission_leads).toHaveLength(0);
    const spent = await leadHarness({
      rateAllowed: (id) => !id.startsWith('admissions-lead:contact:'),
    });
    await expect(spent.intake.submit(submission())).resolves.toEqual(ACK);
    expect(spent.tables.admission_leads).toHaveLength(0);
    expect(
      Reflect.getMetadata(
        'THROTTLER:LIMITlong',
        AdmissionsLeadPublicController.prototype.submit,
      ),
    ).toBe(3);

    // Outage: no provider is called in the request, so the accepted lead stays
    // pending with no faked follow-up outcome, and its dispatch fact is durable.
    expect(h.outbox.all().map((row) => row.event_type)).toEqual([
      'ADMISSION_LEAD_RECEIVED',
    ]);
    expectNoIdentityOrConsent(h);
  });

  it('BP-BLUEPRINT-0191-R01-AC-001: Lead capture: Lead capture has existing separate candidates without implied analytics', async () => {
    // The real analytics gate with no approved inventory and a provider that is
    // down: the lead is accepted under the published policy, retained, and no
    // analytics envelope reaches the provider.
    const sink = { record: jest.fn().mockRejectedValue(new Error('down')) };
    const gate = new ProductAnalyticsGate(
      new NoProductAnalyticsApproval(),
      sink,
    );
    const h = await leadHarness({ analyticsGate: gate });

    await expect(h.intake.submit(submission())).resolves.toEqual(ACK);

    expect(h.tables.admission_leads).toHaveLength(1);
    expect(h.tables.admission_leads[0]).toMatchObject({
      purpose: LEAD_PURPOSE,
      policy_version: 1,
      lead_state: 'PENDING_FOLLOW_UP',
    });
    // Only the minimum fields are retained: no address, agent or device data.
    for (const key of Object.keys(h.tables.admission_leads[0])) {
      expect(key).not.toMatch(/ip_address|user_agent|device|session|analytics/);
    }
    expect(sink.record).not.toHaveBeenCalled();
    expect(h.outbox.all().map((row) => row.event_type)).toEqual([
      'ADMISSION_LEAD_RECEIVED',
    ]);
  });

  it('BP-BLUEPRINT-0192-R01-AC-001: Lead capture: Lead conversion cannot silently create identity or consent', async () => {
    const h = await leadHarness({
      leads: [seededLead()],
      followups: [approvedFollowUp()],
      grantSource: GRANTS,
    });

    // The first response is lost; the caller retries with the same intent and
    // then with a fresh one. Every answer names the same lineage.
    const first = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-us047-0192-a'),
      LEAD_STAFF,
    );
    const sameIntent = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-us047-0192-a'),
      LEAD_STAFF,
    );
    const freshIntent = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-us047-0192-b'),
      LEAD_STAFF,
    );

    expect(sameIntent).toEqual(first);
    expect(freshIntent).toEqual(first);
    expect(h.tables.admission_applications).toHaveLength(1);
    expect(h.tables.admission_lead_conversions).toHaveLength(1);
    expect(h.tables.admission_leads[0].lead_state).toBe('CONVERTED');

    // Only authorized fields: scope and DRAFT state, nothing copied from the lead.
    expect(h.tables.admission_applications[0]).toMatchObject({
      tenant_id: LEAD_TENANT,
      organization_id: LEAD_SCHOOL,
      state: 'DRAFT',
    });
    for (const key of Object.keys(h.tables.admission_applications[0])) {
      expect(key).not.toMatch(
        /contact|email|phone|user|account|guardian|payer|consent|applicant/,
      );
    }
    expect(JSON.stringify(h.tables.admission_applications)).not.toContain(
      'amina',
    );
    // No follow-up call is inferred and no further fact beyond the conversion.
    expect(h.tables.admission_lead_followups).toHaveLength(1);
    expect(h.outbox.all().map((row) => row.event_type)).toEqual([
      'ADMISSION_LEAD_CONVERTED',
    ]);
    expect(Object.keys(first).sort()).toEqual(
      [
        'application_id',
        'application_state',
        'created_at',
        'id',
        'lead_id',
      ].sort(),
    );
  });

  it('BP-BLUEPRINT-0382-R01-AC-001: Lead capture: Gate public marketing lead capture and follow-up as separate approved operations', () => {
    // The profile admits neither operation, and each is its own catalogue row.
    expect(isAdmissionsRowAdmitted('BP-LEAD-CAPTURE-001')).toBe(false);
    expect(isAdmissionsRowAdmitted('BP-LEAD-FOLLOWUP-001')).toBe(false);
    expect(isAdmissionsRowAdmitted('BP-LEAD-CONVERSION-IDENTITY-001')).toBe(
      false,
    );

    // Direct calls are denied per operation, each naming its own row.
    const denied = [
      deniedRow(
        releaseContext(
          AdmissionsLeadPublicController,
          AdmissionsLeadPublicController.prototype.submit,
        ),
      ),
      deniedRow(
        releaseContext(
          AdmissionsLeadController,
          AdmissionsLeadController.prototype.recordFollowUp,
        ),
      ),
      deniedRow(
        releaseContext(
          AdmissionsLeadController,
          AdmissionsLeadController.prototype.list,
        ),
      ),
      deniedRow(
        releaseContext(
          AdmissionsLeadController,
          AdmissionsLeadController.prototype.convert,
        ),
      ),
    ];
    expect(denied).toEqual([
      'BP-LEAD-CAPTURE-001',
      'BP-LEAD-FOLLOWUP-001',
      'BP-LEAD-FOLLOWUP-001',
      'BP-LEAD-CONVERSION-IDENTITY-001',
    ]);

    // The denial runs before authentication on both lead controllers, so an
    // unauthenticated direct call meets it too. It is bound to the lead handlers
    // only; public page rendering is a marketing-surface concern and calls none.
    const publicGuards = Reflect.getMetadata(
      GUARDS_METADATA,
      AdmissionsLeadPublicController,
    ) as unknown[];
    const staffGuards = Reflect.getMetadata(
      GUARDS_METADATA,
      AdmissionsLeadController,
    ) as unknown[];
    expect(publicGuards[0]).toBe(AdmissionsReleaseGuard);
    expect(staffGuards[0]).toBe(AdmissionsReleaseGuard);
  });

  it('BP-LEAD-CONVERSION-IDENTITY-AC-001: Lead conversion: converting the same lead twice yields one lineage with no inferred identity', async () => {
    // Two leads with the same contact in different purposes stay two leads; a
    // conversion never links identities by email or phone.
    const twin = seededLead({
      id: '80000000-0000-0000-0000-0000000f1399',
      purpose: 'DEMO_REQUEST',
      intake_digest: 'e'.repeat(64),
    });
    const h = await leadHarness({
      leads: [seededLead(), twin],
      followups: [
        approvedFollowUp(),
        {
          ...approvedFollowUp(),
          id: 'followup-us047-twin',
          lead_id: twin.id,
          intent_id: 'intent-us047-twin',
        },
      ],
      grantSource: GRANTS,
    });

    const once = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-us047-identity-a'),
      LEAD_STAFF,
    );
    const again = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-us047-identity-b'),
      LEAD_STAFF,
    );
    const other = await h.conversions.convert(
      LEAD_TENANT,
      twin.id as string,
      convert('intent-us047-identity-c'),
      LEAD_STAFF,
    );

    expect(again).toEqual(once);
    expect(other.application_id).not.toBe(once.application_id);
    expect(h.tables.admission_applications).toHaveLength(2);
    expect(h.tables.admission_lead_conversions).toHaveLength(2);
    for (const application of h.tables.admission_applications) {
      expect(application.state).toBe('DRAFT');
      for (const key of Object.keys(application)) {
        expect(key).not.toMatch(
          /contact|email|phone|user|account|guardian|payer|consent|applicant/,
        );
      }
    }
    // A replay of an intent against a different lead is refused, never merged.
    const reused = await failure(
      h.conversions.convert(
        LEAD_TENANT,
        twin.id as string,
        convert('intent-us047-identity-a'),
        LEAD_STAFF,
      ),
    );
    expect(reused.code).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
    expect(h.tables.admission_lead_followups).toHaveLength(2);
  });

  it('BP-LEAD-FOLLOWUP-AC-001 (BP-LEAD-001): Lead control: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure', async () => {
    const h = await leadHarness({ leads: [seededLead()], grantSource: GRANTS });

    // A provider timeout is recorded as a timeout and the lead stays open.
    await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('intent-us047-fu-timeout', { disposition: 'PROVIDER_TIMEOUT' }),
      LEAD_STAFF,
    );
    let page = await h.inbox.list(LEAD_TENANT, LEAD_STAFF, {
      organization_id: LEAD_SCHOOL,
    });
    expect(page.data[0]).toMatchObject({
      lead_state: 'PENDING_FOLLOW_UP',
      latest_disposition: 'PROVIDER_TIMEOUT',
    });

    // A channel the visitor did not choose is unauthorized marketing: refused.
    const marketing = await failure(
      h.followUps.record(
        LEAD_TENANT,
        LEAD_ID,
        attempt('intent-us047-fu-sms', { channel: 'SMS' }),
        LEAD_STAFF,
      ),
    );
    expect(marketing.code).toBe(ErrorCode.ADMISSIONS_LEAD_FOLLOWUP_INVALID);

    // An opt-out closes the lead and refuses every later contact.
    await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('intent-us047-fu-optout', { disposition: 'OPT_OUT' }),
      LEAD_STAFF,
    );
    const after = await failure(
      h.followUps.record(
        LEAD_TENANT,
        LEAD_ID,
        attempt('intent-us047-fu-after'),
        LEAD_STAFF,
      ),
    );
    expect(after.code).toBe(ErrorCode.ADMISSIONS_LEAD_OPTED_OUT);
    page = await h.inbox.list(LEAD_TENANT, LEAD_STAFF, {
      organization_id: LEAD_SCHOOL,
    });
    expect(page.data[0]).toMatchObject({
      lead_state: 'CLOSED',
      latest_disposition: 'OPT_OUT',
    });
    // The earlier failure is not overwritten: both attempts are kept.
    expect(
      h.tables.admission_lead_followups.map((row) => row.disposition),
    ).toEqual(['PROVIDER_TIMEOUT', 'OPT_OUT']);
  });
});
