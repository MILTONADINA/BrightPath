import { HttpException } from '@nestjs/common';
import { RELEASE_OPERATION_DISABLED_KEY } from '../common/decorators/release-operation-disabled.decorator';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { ClinicalDetailController } from './clinical-detail.controller';
import {
  CLINICAL_DETAIL_RELEASE_OPERATION,
  readClinicalEncounterDetail,
} from './clinical-detail.helper';
import {
  CLINICAL_RELEASE_OPERATION,
  type ClinicalReadPurposePort,
} from './clinical.helper';
import { ClinicalProjection } from './dto/clinical.dto';

/**
 * US-07.2 / FR-002 (BP-HEALTH-ENCOUNTER-AC-001) through the detail read
 * GET /clinical/encounters/{id}: one encounter identity with attributable
 * history in immutable order; a general (non-clinical) projection never gets
 * diagnosis or free text; every cross-scope miss is one indistinguishable
 * 404; no purpose is a 403; the route is release-gated (FR-009); the read
 * audit fact carries no clinical content and no learner id (FR-012).
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '19191919-1919-4919-8919-191919191919';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const SCHOOL_B = '29292929-2929-4929-8929-292929292929';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const ENCOUNTER = '44444444-4444-4444-8444-444444444444';
const NURSE = '55555555-5555-4555-8555-555555555555';
const CORRECTOR = '56565656-5656-4565-8565-565656565656';
const SCOPE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };
const SCOPE_B = { tenantWide: false, organizationIds: [SCHOOL_B] };
const DIAGNOSIS = 'US072D-DIAGNOSIS';
const NOTES = 'US072D-NOTES';
const COMPLAINT = 'US072D-COMPLAINT';
const REASON = 'US072D-CORRECTION-REASON';

const encounterRow = () => ({
  id: ENCOUNTER,
  tenant_id: TENANT,
  student_id: LEARNER,
  organization_id: SCHOOL_A,
  version_no: 2,
  visit_date: new Date('2026-11-12T00:00:00Z'),
  visit_time: new Date('1970-01-01T11:00:00Z'),
  complaint: COMPLAINT,
  diagnosis: null,
  treatment: null,
  prescription: null,
  temperature: null,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: true,
  attended_by: NURSE,
  notes: NOTES,
  status: 'observation',
  deleted_at: null,
  created_at: new Date('2026-11-12T11:01:00Z'),
  updated_at: new Date('2026-11-12T12:01:00Z'),
  consent_policy_version_id: null,
});

const versionRows = () => [
  {
    version_no: 1,
    base_version_no: null,
    actor_id: NURSE,
    reason: 'ENCOUNTER_CREATED',
    created_at: new Date('2026-11-12T11:01:00Z'),
  },
  {
    version_no: 2,
    base_version_no: 1,
    actor_id: CORRECTOR,
    reason: REASON,
    created_at: new Date('2026-11-12T12:01:00Z'),
  },
];

type Where = Record<string, unknown>;

/** A tiny scoped store: a row is returned only when every predicate matches. */
function world(
  stored: Omit<ReturnType<typeof encounterRow>, 'deleted_at'> & {
    deleted_at: Date | null;
  } = encounterRow(),
) {
  const matches = (where: Where) =>
    where.id === stored.id &&
    where.tenant_id === stored.tenant_id &&
    where.deleted_at === null &&
    stored.deleted_at === null &&
    (where.organization_id === undefined ||
      where.organization_id === stored.organization_id ||
      ((where.organization_id as { in?: string[] }).in ?? []).includes(
        stored.organization_id,
      )) &&
    (where.student_id === undefined || where.student_id === stored.student_id);
  const tx = {
    clinic_visits: {
      findFirst: jest.fn(async ({ where }: { where: Where }) =>
        matches(where) ? stored : null,
      ),
    },
    clinic_visit_items: {
      findMany: jest.fn(async (_args: { where: Where }) => [
        { kind: 'diagnosis', content: DIAGNOSIS },
      ]),
    },
    clinic_visit_versions: {
      findMany: jest.fn(
        async (_args: { where: Where; orderBy: unknown; take: number }) =>
          versionRows(),
      ),
    },
    audit_logs: { create: jest.fn(async (_args: { data: Where }) => ({})) },
  };
  const prisma = {
    clinic_visits: {
      findFirst: jest.fn(async ({ where }: { where: Where }) =>
        matches(where)
          ? {
              id: stored.id,
              organization_id: stored.organization_id,
              student_id: stored.student_id,
            }
          : null,
      ),
    },
    students: {
      findFirst: jest.fn(async ({ where }: { where: Where }) =>
        where.id === LEARNER && where.tenant_id === TENANT
          ? { id: LEARNER, organization_id: SCHOOL_A }
          : null,
      ),
    },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { prisma, tx, db: prisma as unknown as PrismaService };
}

const grant = (clinicalContentRead: boolean): ClinicalReadPurposePort => ({
  readGrant: jest.fn(async () => ({ clinicalContentRead })),
});

const ctx = (scope = SCOPE_A, tenantId = TENANT) => ({
  tenantId,
  actorId: NURSE,
  scope,
});

const PURPOSE = { purpose: 'CLINICAL_CARE' };

async function failure(p: Promise<unknown>): Promise<HttpException> {
  return (await p.catch((e: unknown) => e)) as HttpException;
}

describe('US-07.2 encounter detail read (GET /clinical/encounters/{id})', () => {
  it('returns one encounter identity with attributable versions in immutable order', async () => {
    const { db, tx } = world();
    const body = await readClinicalEncounterDetail(
      db,
      grant(true),
      ctx(),
      ENCOUNTER,
      PURPOSE,
    );
    expect(body.id).toBe(ENCOUNTER);
    expect(body.student_id).toBe(LEARNER);
    expect(body.version_no).toBe(2);
    expect(body.projection).toBe(ClinicalProjection.CLINICAL);
    expect(body.versions).toEqual([
      {
        version_no: 1,
        base_version_no: null,
        recorded_by: NURSE,
        recorded_at: '2026-11-12T11:01:00.000Z',
        reason: 'ENCOUNTER_CREATED',
      },
      {
        version_no: 2,
        base_version_no: 1,
        recorded_by: CORRECTOR,
        recorded_at: '2026-11-12T12:01:00.000Z',
        reason: REASON,
      },
    ]);
    expect(body.versions_truncated).toBe(false);
    const versionQuery = tx.clinic_visit_versions.findMany.mock.calls[0][0];
    expect(versionQuery).toMatchObject({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        visit_id: ENCOUNTER,
      },
      orderBy: [{ version_no: 'asc' }],
    });
    expect(versionQuery.take).toBeLessThanOrEqual(101);
    expect(body.clinical).toMatchObject({
      complaint: COMPLAINT,
      diagnosis: DIAGNOSIS,
      notes: NOTES,
      treatment: null,
    });
  });

  it('a non-clinical projection withholds diagnosis, free text and the correction history', async () => {
    const { db, tx } = world();
    const body = await readClinicalEncounterDetail(
      db,
      grant(false),
      ctx(),
      ENCOUNTER,
      PURPOSE,
    );
    expect(body.projection).toBe(ClinicalProjection.GENERAL);
    expect(body.clinical).toBeNull();
    expect(body.versions).toBeNull();
    const serialized = JSON.stringify(body);
    for (const secret of [DIAGNOSIS, NOTES, COMPLAINT, REASON]) {
      expect(serialized).not.toContain(secret);
    }
    expect(tx.clinic_visit_items.findMany).not.toHaveBeenCalled();
    expect(tx.clinic_visit_versions.findMany).not.toHaveBeenCalled();
  });

  it('a tenant-wide scope never reads clinical content even with the content grant', async () => {
    const { db } = world();
    const body = await readClinicalEncounterDetail(
      db,
      grant(true),
      ctx({ tenantWide: true, organizationIds: [] }),
      ENCOUNTER,
      PURPOSE,
    );
    expect(body.projection).toBe(ClinicalProjection.GENERAL);
    expect(JSON.stringify(body)).not.toContain(DIAGNOSIS);
  });

  it('every query predicates tenant, the learner leaf, the resource id and deleted_at null', async () => {
    const { db, prisma, tx } = world();
    await readClinicalEncounterDetail(
      db,
      grant(true),
      ctx(),
      ENCOUNTER,
      PURPOSE,
    );
    expect(prisma.clinic_visits.findFirst.mock.calls[0][0].where).toMatchObject(
      {
        id: ENCOUNTER,
        tenant_id: TENANT,
        deleted_at: null,
        restricted_at: null,
        organization_id: { in: [SCHOOL_A] },
      },
    );
    expect(tx.clinic_visits.findFirst.mock.calls[0][0].where).toEqual({
      id: ENCOUNTER,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      student_id: LEARNER,
      deleted_at: null,
      restricted_at: null,
    });
    expect(tx.clinic_visit_items.findMany.mock.calls[0][0].where).toMatchObject(
      {
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        visit_id: ENCOUNTER,
      },
    );
  });

  it('cross-tenant, cross-school and unknown ids answer one indistinguishable 404', async () => {
    const bodies: unknown[] = [];
    for (const [scope, tenant, id] of [
      [SCOPE_B, TENANT, ENCOUNTER],
      [SCOPE_A, OTHER_TENANT, ENCOUNTER],
      [SCOPE_A, TENANT, '45454545-4545-4545-8545-454545454545'],
    ] as const) {
      const { db, tx } = world();
      const err = await failure(
        readClinicalEncounterDetail(
          db,
          grant(true),
          ctx(scope, tenant),
          id,
          PURPOSE,
        ),
      );
      expect(err.getStatus()).toBe(404);
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
      bodies.push(err.getResponse());
    }
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
    expect((bodies[0] as { code?: string }).code).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    expect(JSON.stringify(bodies[0])).not.toContain(ENCOUNTER);
  });

  it('a soft-deleted encounter is the same 404', async () => {
    const { db } = world({ ...encounterRow(), deleted_at: new Date() });
    const err = await failure(
      readClinicalEncounterDetail(db, grant(true), ctx(), ENCOUNTER, PURPOSE),
    );
    expect(err.getStatus()).toBe(404);
  });

  it('no purpose is a 403 before any domain read', async () => {
    const { db, prisma } = world();
    const err = await failure(
      readClinicalEncounterDetail(db, grant(true), ctx(), ENCOUNTER, {}),
    );
    expect(err.getStatus()).toBe(403);
    expect((err.getResponse() as { code?: string }).code).toBe(
      ErrorCode.CLINICAL_READ_PURPOSE_MISSING,
    );
    expect(prisma.clinic_visits.findFirst).not.toHaveBeenCalled();
  });

  it('an ungranted purpose is a 403 and nothing is read or audited', async () => {
    const { db, tx } = world();
    const err = await failure(
      readClinicalEncounterDetail(
        db,
        { readGrant: async () => null },
        ctx(),
        ENCOUNTER,
        PURPOSE,
      ),
    );
    expect(err.getStatus()).toBe(403);
    expect(tx.clinic_visits.findFirst).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('FR-012: the read audit fact carries no clinical content and no learner id', async () => {
    const { db, tx } = world();
    await readClinicalEncounterDetail(
      db,
      grant(true),
      ctx(),
      ENCOUNTER,
      PURPOSE,
    );
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    const fact = JSON.stringify(tx.audit_logs.create.mock.calls[0][0]);
    for (const secret of [DIAGNOSIS, NOTES, COMPLAINT, REASON, LEARNER]) {
      expect(fact).not.toContain(secret);
    }
    expect(tx.audit_logs.create.mock.calls[0][0]).toMatchObject({
      data: {
        tenant_id: TENANT,
        school_id: SCHOOL_A,
        action: 'READ',
        resource_type: 'ClinicalEncounter',
      },
    });
  });

  it('FR-009: the route is release-gated (disabled metadata present)', () => {
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        ClinicalDetailController,
      ),
    ).toBe(CLINICAL_RELEASE_OPERATION.FAMILY);
    expect(
      Reflect.getMetadata(
        RELEASE_OPERATION_DISABLED_KEY,
        ClinicalDetailController.prototype.readEncounter,
      ),
    ).toBe(CLINICAL_DETAIL_RELEASE_OPERATION.ENCOUNTER_READ);
  });
});
