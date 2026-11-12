import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsLeadController } from './admissions-lead.controller';
import { AdmissionsLeadConvertDto } from './dto/admissions-lead-staff.dto';
import {
  grantsByUser,
  LEAD_ID,
  LEAD_OTHER_SCHOOL,
  LEAD_SCHOOL,
  LEAD_STAFF,
  LEAD_TENANT,
  leadHarness,
  LeadRow,
  LeadSeed,
  seededLead,
} from './testing/admissions-lead.spec-helper';

// BP-LEAD-CONVERSION-IDENTITY-001 (FR-014, features/feature-04-admissions.md). The
// conversion service runs for real. An approved lead becomes one DRAFT application
// lineage; converting again, with a lost response, yields the same lineage; nothing
// about the visitor is copied and no account, guardian, payer or consent is created.

const GRANTS = grantsByUser({ [LEAD_STAFF]: [LEAD_SCHOOL] });

function followUp(disposition: string, at: string): LeadRow {
  return {
    id: `followup-${disposition}-${at}`,
    tenant_id: LEAD_TENANT,
    organization_id: LEAD_SCHOOL,
    lead_id: LEAD_ID,
    disposition,
    created_at: new Date(at),
  };
}

function seed(over: LeadSeed = {}): LeadSeed {
  return {
    leads: [seededLead()],
    followups: [followUp('APPROVED_FOR_APPLICATION', '2026-11-02T08:00:00Z')],
    grantSource: GRANTS,
    ...over,
  };
}

function convert(intent: string, school = LEAD_SCHOOL) {
  return Object.assign(new AdmissionsLeadConvertDto(), {
    intent_id: intent,
    organization_id: school,
  });
}

async function codeOf(promise: Promise<unknown>): Promise<unknown> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  return error instanceof DomainException ? error.code : error;
}

describe('BP-LEAD-CONVERSION-IDENTITY-001 (FR-014) lead conversion', () => {
  it('converts an approved lead into one DRAFT application, one lineage row, a CONVERTED lead, audit and outbox', async () => {
    const h = await leadHarness(seed());

    const view = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-fr014-convert-01'),
      LEAD_STAFF,
    );

    expect(view).toMatchObject({
      lead_id: LEAD_ID,
      application_state: 'DRAFT',
    });
    expect(h.tables.admission_applications).toHaveLength(1);
    expect(h.tables.admission_applications[0]).toMatchObject({
      tenant_id: LEAD_TENANT,
      organization_id: LEAD_SCHOOL,
      state: 'DRAFT',
    });
    expect(h.tables.admission_lead_conversions).toHaveLength(1);
    expect(h.tables.admission_leads[0].lead_state).toBe('CONVERTED');
    expect(h.outbox.all().map((row) => row.event_type)).toEqual([
      'ADMISSION_LEAD_CONVERTED',
    ]);
  });

  it('yields one application lineage when the same lead is converted twice after a lost response', async () => {
    const h = await leadHarness(seed());
    const first = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-fr014-twice-01'),
      LEAD_STAFF,
    );
    const sameIntent = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-fr014-twice-01'),
      LEAD_STAFF,
    );
    const newIntent = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-fr014-twice-02'),
      LEAD_STAFF,
    );

    expect(sameIntent).toEqual(first);
    expect(newIntent.application_id).toBe(first.application_id);
    expect(h.tables.admission_applications).toHaveLength(1);
    expect(h.tables.admission_lead_conversions).toHaveLength(1);
    expect(h.outbox.all()).toHaveLength(1);
  });

  it('carries no visitor data and links no account, guardian or payer', async () => {
    const h = await leadHarness(seed());
    const view = await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-fr014-identity-01'),
      LEAD_STAFF,
    );

    const written = JSON.stringify([
      view,
      h.tables.admission_applications,
      h.tables.admission_lead_conversions,
      h.audit.logAwait.mock.calls,
      h.outbox.all(),
    ]);
    expect(written).not.toContain('amina');
    expect(written).not.toContain('Visitor');
    expect(Object.keys(h.tables.admission_applications[0]).sort()).toEqual([
      'created_at',
      'id',
      'lead_state',
      'organization_id',
      'state',
      'tenant_id',
    ]);
    expect(h.outbox.all().map((row) => row.event_type)).not.toContain(
      'ADMISSION_LEAD_FOLLOWED_UP',
    );
  });

  it('refuses a lead that was never approved, or whose last disposition is no longer an approval', async () => {
    const unapproved = await leadHarness(seed({ followups: [] }));
    const optedOut = await leadHarness(
      seed({
        followups: [
          followUp('APPROVED_FOR_APPLICATION', '2026-11-02T08:00:00Z'),
          followUp('OPT_OUT', '2026-11-03T08:00:00Z'),
        ],
      }),
    );

    for (const h of [unapproved, optedOut]) {
      expect(
        await codeOf(
          h.conversions.convert(
            LEAD_TENANT,
            LEAD_ID,
            convert('intent-fr014-refused-01'),
            LEAD_STAFF,
          ),
        ),
      ).toBe(ErrorCode.ADMISSIONS_LEAD_NOT_APPROVED);
      expect(h.tables.admission_applications).toHaveLength(0);
    }
  });

  it('refuses a closed lead and a lead past its retention', async () => {
    const closed = await leadHarness(
      seed({ leads: [seededLead({ lead_state: 'CLOSED' })] }),
    );
    const expired = await leadHarness(
      seed({
        leads: [
          seededLead({
            retention_expires_at: new Date('2020-01-01T00:00:00Z'),
          }),
        ],
      }),
    );

    expect(
      await codeOf(
        closed.conversions.convert(
          LEAD_TENANT,
          LEAD_ID,
          convert('intent-fr014-closed-01'),
          LEAD_STAFF,
        ),
      ),
    ).toBe(ErrorCode.ADMISSIONS_LEAD_STATE_CONFLICT);
    expect(
      await codeOf(
        expired.conversions.convert(
          LEAD_TENANT,
          LEAD_ID,
          convert('intent-fr014-expired-01'),
          LEAD_STAFF,
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('leaves no application, lineage or state change when the audit fact fails', async () => {
    const h = await leadHarness(seed({ auditFails: true }));

    await expect(
      h.conversions.convert(
        LEAD_TENANT,
        LEAD_ID,
        convert('intent-fr014-audit-01'),
        LEAD_STAFF,
      ),
    ).rejects.toThrow('audit unavailable');
    expect(h.tables.admission_applications).toHaveLength(0);
    expect(h.tables.admission_lead_conversions).toHaveLength(0);
    expect(h.tables.admission_leads[0].lead_state).toBe('PENDING_FOLLOW_UP');
  });

  it('refuses an intent reused for another lead, a foreign school and a caller with no grant', async () => {
    const h = await leadHarness(seed());
    await h.conversions.convert(
      LEAD_TENANT,
      LEAD_ID,
      convert('intent-fr014-reuse-01'),
      LEAD_STAFF,
    );

    expect(
      await codeOf(
        h.conversions.convert(
          LEAD_TENANT,
          '80000000-0000-0000-0000-0000000f9999',
          convert('intent-fr014-reuse-01'),
          LEAD_STAFF,
        ),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST);
    expect(
      await codeOf(
        h.conversions.convert(
          LEAD_TENANT,
          LEAD_ID,
          convert('intent-fr014-foreign-01', LEAD_OTHER_SCHOOL),
          LEAD_STAFF,
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        h.conversions.convert(
          LEAD_TENANT,
          LEAD_ID,
          convert('intent-fr014-nogrant-01'),
          '50000000-0000-0000-0000-0000000f9999',
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('is gated by the Idempotency-Key guard and a 30 per minute budget on the route', () => {
    const handler = AdmissionsLeadController.prototype.convert;

    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(
      AdmissionsIdempotencyKeyGuard,
    );
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(30);
  });
});
