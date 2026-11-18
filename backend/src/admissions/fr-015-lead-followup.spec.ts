import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsLeadController } from './admissions-lead.controller';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AdmissionsLeadFollowUpDto } from './dto/admissions-lead-staff.dto';
import {
  grantsByUser,
  LEAD_ID,
  LEAD_OTHER_SCHOOL,
  LEAD_OWNER,
  LEAD_PURPOSE,
  LEAD_SCHOOL,
  LEAD_STAFF,
  LEAD_TENANT,
  leadHarness,
  LeadSeed,
  seededLead,
} from './testing/admissions-lead.spec-helper';

// BP-LEAD-FOLLOWUP-001 (FR-015, features/feature-04-admissions.md). The follow-up
// service runs for real. A contact attempt keeps the purpose and channel the visitor
// chose, names an owner who may follow up in the school, and records the truthful
// disposition. An opt-out or wrong recipient takes no more contact.

const GRANTS = grantsByUser({
  [LEAD_STAFF]: [LEAD_SCHOOL],
  [LEAD_OWNER]: [LEAD_SCHOOL],
});

function seed(over: LeadSeed = {}): LeadSeed {
  return { leads: [seededLead()], grantSource: GRANTS, ...over };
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

async function codeOf(promise: Promise<unknown>): Promise<unknown> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  return error instanceof DomainException ? error.code : error;
}

describe('BP-LEAD-FOLLOWUP-001 (FR-015) lead follow-up', () => {
  it('records one contact attempt with owner, purpose, channel and disposition, plus audit and outbox', async () => {
    const h = await leadHarness(seed());

    const view = await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('intent-fr015-contact-01'),
      LEAD_STAFF,
    );

    expect(view).toMatchObject({
      lead_id: LEAD_ID,
      disposition: 'CONTACTED',
      channel: 'EMAIL',
      purpose: LEAD_PURPOSE,
      assigned_owner_id: LEAD_OWNER,
      lead_state: 'PENDING_FOLLOW_UP',
    });
    expect(h.tables.admission_lead_followups).toHaveLength(1);
    expect(h.tables.admission_lead_followups[0]).toMatchObject({
      recorded_by: LEAD_STAFF,
    });
    expect(h.audit.logAwait).toHaveBeenCalledTimes(1);
    expect(h.outbox.all().map((row) => row.event_type)).toEqual([
      'ADMISSION_LEAD_FOLLOWED_UP',
    ]);
  });

  it('records a provider timeout as a timeout, keeps the lead open and hides nothing', async () => {
    const h = await leadHarness(seed());
    await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('intent-fr015-timeout-01', { disposition: 'PROVIDER_TIMEOUT' }),
      LEAD_STAFF,
    );

    const page = await h.inbox.list(LEAD_TENANT, LEAD_STAFF, {
      organization_id: LEAD_SCHOOL,
    });
    expect(page.data[0]).toMatchObject({
      lead_state: 'PENDING_FOLLOW_UP',
      latest_disposition: 'PROVIDER_TIMEOUT',
    });
  });

  it('replays one intent to one follow-up, and refuses the intent with a changed attempt', async () => {
    const h = await leadHarness(seed());
    const first = await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('intent-fr015-replay-01'),
      LEAD_STAFF,
    );
    const replay = await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('intent-fr015-replay-01'),
      LEAD_STAFF,
    );

    expect(replay).toEqual(first);
    expect(h.tables.admission_lead_followups).toHaveLength(1);
    expect(
      await codeOf(
        h.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('intent-fr015-replay-01', { disposition: 'NO_ANSWER' }),
          LEAD_STAFF,
        ),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST);
  });

  it.each<[string, string, ErrorCode]>([
    [
      'OPT_OUT',
      'intent-fr015-after-optout',
      ErrorCode.ADMISSIONS_LEAD_OPTED_OUT,
    ],
    [
      'WRONG_RECIPIENT',
      'intent-fr015-after-wrong',
      ErrorCode.ADMISSIONS_LEAD_WRONG_RECIPIENT,
    ],
  ])(
    'closes the lead on %s and refuses every later contact',
    async (disposition, intent, code) => {
      const h = await leadHarness(seed());
      const view = await h.followUps.record(
        LEAD_TENANT,
        LEAD_ID,
        attempt(`intent-fr015-${disposition}`, { disposition }),
        LEAD_STAFF,
      );
      expect(view.lead_state).toBe('CLOSED');
      // The state is CLOSED but the disposition message is what the caller must see.
      expect(
        await codeOf(
          h.followUps.record(LEAD_TENANT, LEAD_ID, attempt(intent), LEAD_STAFF),
        ),
      ).toBe(code);
      expect(h.tables.admission_lead_followups).toHaveLength(1);
    },
  );

  it('refuses a channel or purpose the visitor did not choose (no unauthorized marketing)', async () => {
    const h = await leadHarness(seed());

    expect(
      await codeOf(
        h.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('intent-fr015-channel-01', { channel: 'SMS' }),
          LEAD_STAFF,
        ),
      ),
    ).toBe(ErrorCode.ADMISSIONS_LEAD_FOLLOWUP_INVALID);
    expect(
      await codeOf(
        h.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('intent-fr015-purpose-01', { purpose: 'NEWSLETTER' }),
          LEAD_STAFF,
        ),
      ),
    ).toBe(ErrorCode.ADMISSIONS_LEAD_FOLLOWUP_INVALID);
    expect(h.tables.admission_lead_followups).toHaveLength(0);
  });

  it('refuses an assigned owner who holds no follow-up capability in the school', async () => {
    const h = await leadHarness(
      seed({ grantSource: grantsByUser({ [LEAD_STAFF]: [LEAD_SCHOOL] }) }),
    );

    expect(
      await codeOf(
        h.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('intent-fr015-owner-01'),
          LEAD_STAFF,
        ),
      ),
    ).toBe(ErrorCode.ADMISSIONS_LEAD_OWNER_INVALID);
  });

  it('does not find a lead past its retention, and answers the same 404 as an unknown lead', async () => {
    const h = await leadHarness(
      seed({
        leads: [
          seededLead({
            retention_expires_at: new Date('2020-01-01T00:00:00Z'),
          }),
        ],
      }),
    );
    const expired = await codeOf(
      h.followUps.record(
        LEAD_TENANT,
        LEAD_ID,
        attempt('intent-fr015-expired-01'),
        LEAD_STAFF,
      ),
    );
    const unknown = await codeOf(
      h.followUps.record(
        LEAD_TENANT,
        '80000000-0000-0000-0000-0000000f9999',
        attempt('intent-fr015-unknown-01'),
        LEAD_STAFF,
      ),
    );

    expect(expired).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(unknown).toBe(expired);
  });

  it('refuses a foreign school and a caller with no grant with the identical not-found', async () => {
    const h = await leadHarness(seed());

    for (const [actor, school] of [
      [LEAD_STAFF, LEAD_OTHER_SCHOOL],
      ['50000000-0000-0000-0000-0000000f9999', LEAD_SCHOOL],
    ]) {
      expect(
        await codeOf(
          h.followUps.record(
            LEAD_TENANT,
            LEAD_ID,
            attempt('intent-fr015-foreign-01', { organization_id: school }),
            actor,
          ),
        ),
      ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    }
    expect(h.tables.admission_lead_followups).toHaveLength(0);
  });

  it('stores no follow-up when the audit fact fails', async () => {
    const h = await leadHarness(seed({ auditFails: true }));

    await expect(
      h.followUps.record(
        LEAD_TENANT,
        LEAD_ID,
        attempt('intent-fr015-audit-01', { disposition: 'OPT_OUT' }),
        LEAD_STAFF,
      ),
    ).rejects.toThrow('audit unavailable');
    expect(h.tables.admission_lead_followups).toHaveLength(0);
    expect(h.tables.admission_leads[0].lead_state).toBe('PENDING_FOLLOW_UP');
  });

  it('is gated by the Idempotency-Key guard and a 30 per minute budget on the route', () => {
    const handler = AdmissionsLeadController.prototype.recordFollowUp;

    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(
      AdmissionsIdempotencyKeyGuard,
    );
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(30);
    expect(Reflect.getMetadata('THROTTLER:TTLlong', handler)).toBe(60000);
  });
});
