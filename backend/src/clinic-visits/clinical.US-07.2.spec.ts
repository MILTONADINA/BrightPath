import { HttpException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { ClinicalEncounterCreateService } from './clinical-encounter-create.service';
import { listClinicalEncounters } from './clinical.helper';
import type { ClinicalCreateEncounterDto } from './dto/clinical.dto';

/**
 * US-07.2 (BP-HEALTH-ENCOUNTER-AC-001): Encounter: a general learner profile
 * cannot read diagnoses or clinical free text.
 *
 * Given a learner in the clinician's school leaf scope and a clinician holding
 * the encounter capability under the lawful consent/assent policy; when the
 * clinician records the encounter (twice with one intent); then one encounter
 * identity and attributable history remain, and a general reader gets no
 * diagnosis or free text.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const ENCOUNTER = '44444444-4444-4444-8444-444444444444';
const NURSE = '55555555-5555-4555-8555-555555555555';
const OTHER_NURSE = '56565656-5656-4565-8565-565656565656';
const INTENT = '66666666-6666-4666-8666-666666666666';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };
const DIAGNOSIS = 'US072-DIAGNOSIS';

const row = () => ({
  id: ENCOUNTER,
  tenant_id: TENANT,
  student_id: LEARNER,
  organization_id: SCHOOL_A,
  version_no: 1,
  visit_date: new Date('2026-11-12T00:00:00Z'),
  visit_time: new Date('1970-01-01T11:00:00Z'),
  complaint: 'US072-COMPLAINT',
  diagnosis: null,
  treatment: null,
  prescription: null,
  temperature: null,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: true,
  attended_by: NURSE,
  notes: 'US072-NOTES',
  status: 'observation',
  deleted_at: null,
  created_at: new Date('2026-11-12T11:01:00Z'),
  updated_at: new Date('2026-11-12T11:01:00Z'),
  consent_policy_version_id: null,
});

/** An in-memory intent ledger so the second create sees the first one's row. */
function world() {
  const ledger: Record<string, unknown>[] = [];
  const versions: Record<string, unknown>[] = [];
  const tx = {
    clinic_visits: {
      create: jest.fn(async () => row()),
      findMany: jest.fn(async () => [row()]),
    },
    clinic_visit_items: {
      updateMany: jest.fn(async () => ({ count: 0 })),
      create: jest.fn(async () => ({})),
      findMany: jest.fn(async () => [
        { visit_id: ENCOUNTER, kind: 'diagnosis', content: DIAGNOSIS },
      ]),
    },
    clinic_visit_versions: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        versions.push(data);
        return data;
      }),
    },
    clinic_visit_intents: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        ledger.push(data);
        return data;
      }),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  const prisma = {
    students: {
      findFirst: jest.fn(async () => ({
        id: LEARNER,
        organization_id: SCHOOL_A,
      })),
    },
    clinic_visit_intents: {
      findFirst: jest.fn(async () => ledger[0] ?? null),
    },
    clinical_consent_policy_versions: {
      findFirst: jest.fn(async () => ({
        id: '77777777-7777-4777-8777-777777777777',
        version_no: 3,
      })),
    },
    clinic_visits: { findFirst: jest.fn(async () => row()) },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  const service = new ClinicalEncounterCreateService(
    prisma as unknown as PrismaService,
    {
      hasEncounterCreateAuthority: async () => true,
      assentForEncounter: async () => true,
    },
  );
  return { prisma, tx, service, versions };
}

const create: ClinicalCreateEncounterDto = {
  intent_id: INTENT,
  learner_id: LEARNER,
  complaint: 'US072-COMPLAINT',
  visit_date: '2026-11-12',
  visit_time: '11:00',
  diagnosis: DIAGNOSIS,
  notes: 'US072-NOTES',
};

describe('US-07.2 record or correct a clinical encounter', () => {
  it('BP-HEALTH-ENCOUNTER-AC-001: duplicate visit creation keeps one encounter identity', async () => {
    const { service, tx, versions } = world();
    const first = await service.create(TENANT, NURSE, SCOPE_A, create);
    const second = await service.create(TENANT, NURSE, SCOPE_A, create);

    expect(first.id).toBe(ENCOUNTER);
    expect(second.id).toBe(first.id);
    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(tx.clinic_visits.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(versions).toHaveLength(1);
  });

  it('BP-HEALTH-ENCOUNTER-AC-001: version 1 is attributable to the recording clinician', async () => {
    const { service, versions } = world();
    await service.create(TENANT, NURSE, SCOPE_A, create);
    expect(versions[0]).toMatchObject({
      visit_id: ENCOUNTER,
      version_no: 1,
      actor_id: NURSE,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
    });
  });

  it('BP-HEALTH-ENCOUNTER-AC-001: another clinician reusing the intent is a conflict', async () => {
    const { service } = world();
    await service.create(TENANT, NURSE, SCOPE_A, create);
    const err = (await service
      .create(TENANT, OTHER_NURSE, SCOPE_A, create)
      .catch((e: unknown) => e)) as HttpException;
    expect(err.getStatus()).toBe(409);
    expect((err.getResponse() as { code?: string }).code).toBe(
      ErrorCode.CLINICAL_INTENT_CONFLICT,
    );
  });

  it('BP-HEALTH-ENCOUNTER-AC-001: a general reader gets no diagnosis or free text; a clinical reader does', async () => {
    const { prisma } = world();
    const db = prisma as unknown as PrismaService;
    const ctx = { tenantId: TENANT, actorId: NURSE, scope: SCOPE_A };
    const query = { learner_id: LEARNER, purpose: 'CLINICAL_CARE' };

    const general = await listClinicalEncounters(
      db,
      { readGrant: async () => ({ clinicalContentRead: false }) },
      ctx,
      query,
    );
    const generalBody = JSON.stringify(general);
    expect(generalBody).not.toContain(DIAGNOSIS);
    expect(generalBody).not.toContain('US072-NOTES');
    expect(generalBody).not.toContain('US072-COMPLAINT');

    const clinical = await listClinicalEncounters(
      db,
      { readGrant: async () => ({ clinicalContentRead: true }) },
      ctx,
      query,
    );
    expect(clinical.data[0].clinical).toMatchObject({
      diagnosis: DIAGNOSIS,
      notes: 'US072-NOTES',
      treatment: null,
    });
  });
});
