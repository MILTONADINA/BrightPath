import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AdmissionsLeadController } from './admissions-lead.controller';
import { AdmissionsLeadConversionService } from './admissions-lead-conversion.service';
import { AdmissionsLeadFollowUpService } from './admissions-lead-followup.service';
import { AdmissionsLeadQueryService } from './admissions-lead-query.service';
import {
  admissionsShapePrisma,
  admitAllScope,
  silentAudit,
} from './testing/admissions-shape.spec-helper';

const TENANT = '10000000-0000-4000-8000-0000000000a1';
const SCHOOL = '20000000-0000-4000-8000-0000000000a1';
const ACTOR = '50000000-0000-4000-8000-0000000000a1';
const LEAD_A = '40000000-0000-4000-8000-0000000000a1';
const LEAD_B = '40000000-0000-4000-8000-0000000000a2';
const OWNER = '50000000-0000-4000-8000-0000000000a2';

/** Every `admission_leads` column, so a mapper that leaked one would show. */
const lead = (id: string, receivedAt: string) => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  policy_id: 'a0000000-0000-4000-8000-0000000000a1',
  policy_version: 1,
  purpose: 'ADMISSION_ENQUIRY',
  channel: 'PHONE',
  contact_name: 'Amina',
  contact_value: '+254700000001',
  intake_digest: 'f'.repeat(64),
  lead_state: 'PENDING_FOLLOW_UP',
  received_at: new Date(receivedAt),
  retention_expires_at: new Date('2099-01-01T00:00:00.000Z'),
  updated_at: new Date(receivedAt),
});

function world() {
  const prisma = admissionsShapePrisma({
    admission_leads: [
      lead(LEAD_A, '2026-11-01T08:00:00.000Z'),
      lead(LEAD_B, '2026-11-02T08:00:00.000Z'),
    ],
  });
  const args = [prisma as never, silentAudit, admitAllScope] as const;
  return {
    inbox: new AdmissionsLeadQueryService(prisma as never, admitAllScope),
    followUps: new AdmissionsLeadFollowUpService(...args),
    conversions: new AdmissionsLeadConversionService(...args),
  };
}

const followUp = (intent: string, disposition: string) =>
  ({
    organization_id: SCHOOL,
    purpose: 'ADMISSION_ENQUIRY',
    channel: 'PHONE',
    disposition,
    assigned_owner_id: OWNER,
    intent_id: intent,
  }) as never;

/** INV-CONTRACT-023: inbox, follow-up and conversion publish what their services return. */
describe('INV-CONTRACT-023 admissions lead responses match their published DTOs', () => {
  it('list: a page with a cursor, a last page, and rows with and without a disposition', async () => {
    const w = world();
    await w.followUps.record(
      TENANT,
      LEAD_A,
      followUp('fu-1', 'NO_ANSWER'),
      ACTOR,
    );
    const first = await w.inbox.list(TENANT, ACTOR, {
      organization_id: SCHOOL,
      limit: 1,
    });
    const all = await w.inbox.list(TENANT, ACTOR, {
      organization_id: SCHOOL,
      limit: 5,
    });
    expect(first.meta.nextCursor).toBe(LEAD_A);
    expect(all.meta.nextCursor).toBeNull();
    expect(all.data.map((row) => row.latest_disposition)).toEqual([
      'NO_ANSWER',
      null,
    ]);
    for (const body of [first, all]) {
      expect(
        routeResponseMismatches(AdmissionsLeadController, 'list', body),
      ).toEqual([]);
    }
  });

  it('follow-up: an open contact, its replay and a closing disposition', async () => {
    const w = world();
    const open = await w.followUps.record(
      TENANT,
      LEAD_A,
      followUp('fu-1', 'NO_ANSWER'),
      ACTOR,
    );
    const replay = await w.followUps.record(
      TENANT,
      LEAD_A,
      followUp('fu-1', 'NO_ANSWER'),
      ACTOR,
    );
    const closed = await w.followUps.record(
      TENANT,
      LEAD_B,
      followUp('fu-2', 'NOT_PURSUED'),
      ACTOR,
    );
    expect(closed.lead_state).toBe('CLOSED');
    for (const body of [open, replay, closed]) {
      expect(
        routeResponseMismatches(
          AdmissionsLeadController,
          'recordFollowUp',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('conversion: the first lineage, its replay and the same lineage under a new intent', async () => {
    const w = world();
    await w.followUps.record(
      TENANT,
      LEAD_A,
      followUp('fu-1', 'APPROVED_FOR_APPLICATION'),
      ACTOR,
    );
    const convert = (intent: string) =>
      w.conversions.convert(
        TENANT,
        LEAD_A,
        { organization_id: SCHOOL, intent_id: intent },
        ACTOR,
      );
    const converted = await convert('cv-1');
    const replay = await convert('cv-1');
    const again = await convert('cv-2');
    expect(again.id).toBe(converted.id);
    for (const body of [converted, replay, again]) {
      expect(
        routeResponseMismatches(AdmissionsLeadController, 'convert', body),
      ).toEqual([]);
    }
  });
});
