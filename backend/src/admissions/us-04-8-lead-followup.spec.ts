import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  NoProductAnalyticsApproval,
  ProductAnalyticsApproval,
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

// US-04.8 (features/feature-04-admissions.md): an assigned lead owner records one
// authorized contact attempt and its truthful disposition. Opt-out, withdrawal,
// wrong recipient, provider timeout, correction, deletion and retention expiry
// never create unauthorized marketing and never hide a failed follow-up. The
// follow-up, intake, conversion and inbox services run for real over the shared
// in-memory double.

const OUTSIDER = '50000000-0000-0000-0000-0000000f9999';
const UNKNOWN_LEAD = '80000000-0000-0000-0000-0000000f9999';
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

function submission(): AdmissionsLeadSubmitDto {
  return Object.assign(new AdmissionsLeadSubmitDto(), {
    purpose: LEAD_PURPOSE,
    channel: 'EMAIL',
    contact_name: 'Amina Visitor',
    contact_value: 'amina@example.test',
    notice_version: 'notice-1',
    declares_adult_submitter: true,
  });
}

function convert(intent: string): AdmissionsLeadConvertDto {
  return Object.assign(new AdmissionsLeadConvertDto(), {
    intent_id: intent,
    organization_id: LEAD_SCHOOL,
  });
}

function admitted(): ProductAnalyticsApproval {
  const ref = 'ref-us048';
  return {
    version: 'inventory-us048',
    killSwitchEngaged: false,
    events: [
      {
        id: 'admissions.lead_received',
        purpose: 'Count accepted leads',
        lawfulBasisRef: ref,
        withdrawalRef: ref,
        minorSensitiveAssessmentRef: ref,
        pseudonymizationRef: ref,
        providerTransferRef: ref,
        samplingRef: ref,
        retentionRef: ref,
      },
    ],
  };
}

async function codeOf(promise: Promise<unknown>): Promise<unknown> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  return error instanceof DomainException ? error.code : error;
}

/** No follow-up row or fact may carry or imply marketing consent. */
function expectNoConsent(h: Awaited<ReturnType<typeof leadHarness>>) {
  for (const row of [
    ...h.tables.admission_lead_followups,
    ...h.tables.admission_leads,
  ]) {
    for (const key of Object.keys(row)) {
      expect(key).not.toMatch(/consent|marketing|subscri/);
    }
  }
  for (const fact of h.outbox.all()) {
    expect(String(fact.event_type)).not.toMatch(/CONSENT|MARKETING/);
  }
}

describe('US-04.8 Record an authorized lead follow-up without hiding failure', () => {
  it('BP-LEAD-FOLLOWUP-AC-001: Lead follow-up: opt-out, wrong recipient and failures cannot create unauthorized marketing or hide failure', async () => {
    // Authorization: a caller with no follow-up grant, or a foreign school, meets
    // the same not-found; an assigned owner without the capability is refused.
    const h = await leadHarness(seed());
    expect(
      await codeOf(
        h.followUps.record(LEAD_TENANT, LEAD_ID, attempt('i-048-a'), OUTSIDER),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        h.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('i-048-b', { organization_id: LEAD_OTHER_SCHOOL }),
          LEAD_STAFF,
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        h.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('i-048-c', { assigned_owner_id: OUTSIDER }),
          LEAD_STAFF,
        ),
      ),
    ).toBe(ErrorCode.ADMISSIONS_LEAD_OWNER_INVALID);

    // Purpose/channel: anything the visitor did not choose is refused.
    for (const over of [{ channel: 'WHATSAPP' }, { purpose: 'NEWSLETTER' }]) {
      expect(
        await codeOf(
          h.followUps.record(
            LEAD_TENANT,
            LEAD_ID,
            attempt('i-048-d', over as Partial<AdmissionsLeadFollowUpDto>),
            LEAD_STAFF,
          ),
        ),
      ).toBe(ErrorCode.ADMISSIONS_LEAD_FOLLOWUP_INVALID);
    }
    expect(h.tables.admission_lead_followups).toHaveLength(0);

    // Provider timeout is recorded as a failure, never as contact; the lead stays open.
    const timeout = await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('i-048-timeout', { disposition: 'PROVIDER_TIMEOUT' }),
      LEAD_OWNER,
    );
    expect(timeout).toMatchObject({
      disposition: 'PROVIDER_TIMEOUT',
      lead_state: 'PENDING_FOLLOW_UP',
      assigned_owner_id: LEAD_OWNER,
    });

    // Correction: a recorded attempt cannot be rewritten through its intent; a
    // later attempt is appended and the earlier failure stays visible.
    expect(
      await codeOf(
        h.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('i-048-timeout', { disposition: 'CONTACTED' }),
          LEAD_OWNER,
        ),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST);
    await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('i-048-retry', { disposition: 'NO_ANSWER' }),
      LEAD_OWNER,
    );
    expect(
      h.tables.admission_lead_followups.map((row) => row.disposition),
    ).toEqual(['PROVIDER_TIMEOUT', 'NO_ANSWER']);

    // Opt-out (the visitor withdrawing from contact) closes the lead; every later
    // attempt is blocked and recorded nowhere.
    await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('i-048-optout', { disposition: 'OPT_OUT' }),
      LEAD_OWNER,
    );
    expect(
      await codeOf(
        h.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('i-048-e'),
          LEAD_OWNER,
        ),
      ),
    ).toBe(ErrorCode.ADMISSIONS_LEAD_OPTED_OUT);
    expect(h.tables.admission_lead_followups).toHaveLength(3);
    const page = await h.inbox.list(LEAD_TENANT, LEAD_OWNER, {
      organization_id: LEAD_SCHOOL,
    });
    expect(page.data[0]).toMatchObject({
      lead_state: 'CLOSED',
      latest_disposition: 'OPT_OUT',
    });
    expectNoConsent(h);

    // Wrong recipient closes the lead and blocks the next attempt.
    const wrong = await leadHarness(seed());
    const closed = await wrong.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('i-048-wrong', { disposition: 'WRONG_RECIPIENT' }),
      LEAD_OWNER,
    );
    expect(closed.lead_state).toBe('CLOSED');
    expect(
      await codeOf(
        wrong.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('i-048-f'),
          LEAD_OWNER,
        ),
      ),
    ).toBe(ErrorCode.ADMISSIONS_LEAD_WRONG_RECIPIENT);

    // Retention expiry and deletion: the lead is not found, exactly like an
    // unknown lead, and nothing is recorded against it.
    const expired = await leadHarness(
      seed({
        leads: [
          seededLead({
            retention_expires_at: new Date('2020-01-01T00:00:00Z'),
          }),
        ],
      }),
    );
    const deleted = await leadHarness(seed({ leads: [] }));
    const codes = [
      await codeOf(
        expired.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('i-048-g'),
          LEAD_OWNER,
        ),
      ),
      await codeOf(
        deleted.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('i-048-h'),
          LEAD_OWNER,
        ),
      ),
      await codeOf(
        deleted.followUps.record(
          LEAD_TENANT,
          UNKNOWN_LEAD,
          attempt('i-048-i'),
          LEAD_OWNER,
        ),
      ),
    ];
    expect(codes).toEqual([
      ErrorCode.RESOURCE_NOT_FOUND,
      ErrorCode.RESOURCE_NOT_FOUND,
      ErrorCode.RESOURCE_NOT_FOUND,
    ]);
    expect(expired.tables.admission_lead_followups).toHaveLength(0);
    expect(deleted.tables.admission_lead_followups).toHaveLength(0);

    // A replay after the lead was deleted cannot resurrect a stale success.
    const afterDelete = await leadHarness(seed());
    await afterDelete.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('i-048-replay'),
      LEAD_OWNER,
    );
    afterDelete.tables.admission_leads.splice(0);
    expect(
      await codeOf(
        afterDelete.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('i-048-replay'),
          LEAD_OWNER,
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('BP-BLUEPRINT-0191-R02-AC-001: Lead follow-up: Lead capture has existing separate candidates without implied analytics', async () => {
    // Not admitted: a failing provider is never reached and the lead is kept.
    const unadmittedSink = {
      record: jest.fn().mockRejectedValue(new Error('down')),
    };
    const h = await leadHarness({
      grantSource: GRANTS,
      analyticsGate: new ProductAnalyticsGate(
        new NoProductAnalyticsApproval(),
        unadmittedSink,
      ),
    });
    await expect(h.intake.submit(submission())).resolves.toEqual({
      accepted: true,
    });
    expect(h.tables.admission_leads).toHaveLength(1);
    expect(h.tables.admission_leads[0]).toMatchObject({
      purpose: LEAD_PURPOSE,
      policy_version: 1,
      lead_state: 'PENDING_FOLLOW_UP',
    });

    // The assigned owner's follow-up over the failing provider records the
    // failure truthfully and emits nothing to the analytics provider.
    const leadId = h.tables.admission_leads[0].id as string;
    await h.followUps.record(
      LEAD_TENANT,
      leadId,
      attempt('i-0191-timeout', { disposition: 'PROVIDER_TIMEOUT' }),
      LEAD_OWNER,
    );
    expect(unadmittedSink.record).not.toHaveBeenCalled();
    expect(h.tables.admission_leads[0].lead_state).toBe('PENDING_FOLLOW_UP');
    expect(h.outbox.all().map((row) => row.event_type)).toEqual([
      'ADMISSION_LEAD_RECEIVED',
      'ADMISSION_LEAD_FOLLOWED_UP',
    ]);

    // Separately admitted but the provider is down: the lead is still retained
    // and the visitor sees the same acknowledgement.
    const downSink = { record: jest.fn().mockRejectedValue(new Error('down')) };
    const outage = await leadHarness({
      analyticsGate: new ProductAnalyticsGate(
        { current: () => Promise.resolve(admitted()) },
        downSink,
      ),
    });
    await expect(outage.intake.submit(submission())).resolves.toEqual({
      accepted: true,
    });
    expect(outage.tables.admission_leads).toHaveLength(1);
    expect(downSink.record).toHaveBeenCalledTimes(1);
    expect(downSink.record).toHaveBeenCalledWith({
      eventId: 'admissions.lead_received',
      approvalVersion: 'inventory-us048',
    });
  });

  it('BP-BLUEPRINT-0192-R02-AC-001: Lead follow-up: Lead conversion cannot silently create identity or consent', async () => {
    const h = await leadHarness(seed());
    await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('i-0192-contacted'),
      LEAD_OWNER,
    );
    await h.followUps.record(
      LEAD_TENANT,
      LEAD_ID,
      attempt('i-0192-approved', { disposition: 'APPROVED_FOR_APPLICATION' }),
      LEAD_OWNER,
    );

    // Converted twice with a lost response (same intent, then a fresh intent).
    const first = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('i-0192-convert-a'),
      LEAD_STAFF,
    );
    const replay = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('i-0192-convert-a'),
      LEAD_STAFF,
    );
    const retry = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('i-0192-convert-b'),
      LEAD_STAFF,
    );

    expect(replay).toEqual(first);
    expect(retry).toEqual(first);
    expect(h.tables.admission_applications).toHaveLength(1);
    expect(h.tables.admission_lead_conversions).toHaveLength(1);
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
    // No follow-up call is inferred by the conversion, and no further contact
    // can be recorded on the converted lead.
    expect(h.tables.admission_lead_followups).toHaveLength(2);
    expect(
      await codeOf(
        h.followUps.record(
          LEAD_TENANT,
          LEAD_ID,
          attempt('i-0192-after'),
          LEAD_OWNER,
        ),
      ),
    ).toBe(ErrorCode.ADMISSIONS_LEAD_STATE_CONFLICT);
    expect(h.outbox.all().map((row) => row.event_type)).toEqual([
      'ADMISSION_LEAD_FOLLOWED_UP',
      'ADMISSION_LEAD_FOLLOWED_UP',
      'ADMISSION_LEAD_CONVERTED',
    ]);
    expectNoConsent(h);
  });

  it('BP-BLUEPRINT-0382-R02-AC-001: Lead follow-up: Gate public marketing lead capture and follow-up as separate approved operations', () => {
    const guard = new AdmissionsReleaseGuard(new Reflector());
    const denialOf = (
      controller: object,
      handler: (...args: never[]) => unknown,
    ): unknown => {
      const context = {
        getHandler: () => handler,
        getClass: () => controller,
      } as unknown as ExecutionContext;
      try {
        guard.canActivate(context);
      } catch (error) {
        const denial = error as DomainException;
        expect(denial.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
        return denial.details?.operation;
      }
      throw new Error('an unapproved lead operation was admitted');
    };

    // Follow-up (and its inbox) is its own operation, denied under its own row,
    // apart from capture; admitting capture would not admit follow-up.
    expect(isAdmissionsRowAdmitted('BP-LEAD-FOLLOWUP-001')).toBe(false);
    expect(
      denialOf(
        AdmissionsLeadController,
        AdmissionsLeadController.prototype.recordFollowUp,
      ),
    ).toBe('BP-LEAD-FOLLOWUP-001');
    expect(
      denialOf(
        AdmissionsLeadController,
        AdmissionsLeadController.prototype.list,
      ),
    ).toBe('BP-LEAD-FOLLOWUP-001');
    expect(
      denialOf(
        AdmissionsLeadPublicController,
        AdmissionsLeadPublicController.prototype.submit,
      ),
    ).toBe('BP-LEAD-CAPTURE-001');
  });
});
