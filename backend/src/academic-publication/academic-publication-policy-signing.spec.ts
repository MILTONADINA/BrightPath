import { Prisma } from '@prisma/client';
import { validate } from 'class-validator';
import { AcademicPublicationPolicyService } from './academic-publication-policy.service';
import { admitAcademicPolicy } from './academic-publication-policy-actor.helper';
import { loadSignedAcademicPolicy } from './academic-publication-policy.helper';
import { AcademicPublicationPolicyDraftDto } from './dto/academic-publication-policy.dto';
import {
  FakeAcademicDb,
  actorFor,
  TEACHER,
  uuid,
} from './academic-publication.spec-helper';
import {
  ADMIN,
  STAFF,
  TENANT_A,
  SCHOOL_A,
  SCHOOL_A2,
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';

const actor = actorFor(TEACHER);
// PPS-2: whoever drafts never signs; the second holder of the same school signs.
const signer = { ...actor, actorId: uuid() };
const values: AcademicPublicationPolicyDraftDto = {
  moderation_required: false,
  appeal_enabled: false,
  appeal_window_days: null,
  appeal_evidence_minimum: null,
  bulk_attendance_enabled: false,
  bulk_grade_draft_enabled: false,
};

/** Model PostgreSQL's serializable rejection, not a retry or queued lock. */
class SerializableFake extends FakeAcademicDb {
  private busy = false;
  override async $transaction<T>(
    effect: (tx: unknown) => Promise<T>,
    options?: { isolationLevel: string },
  ): Promise<T> {
    expect(options?.isolationLevel).toBe('Serializable');
    if (this.busy)
      throw new Prisma.PrismaClientKnownRequestError('serialization failure', {
        code: 'P2034',
        clientVersion: 'test',
      });
    this.busy = true;
    try {
      return await super.$transaction(effect);
    } finally {
      this.busy = false;
    }
  }
}

function setup() {
  const db = new SerializableFake();
  return { db, service: new AcademicPublicationPolicyService(db.asPrisma()) };
}

it('BP-ASSESSMENT-POLICY-001 template is explicit prefill and stores nothing', () => {
  const { db, service } = setup();
  expect(service.template()).toEqual({ template: true, ...values });
  expect(db.tables).toEqual({});
});

it('BP-ASSESSMENT-POLICY-001 draft then sign enables only that school and audits both effects', async () => {
  const { db, service } = setup();
  const row = await service.draft(
    actor,
    { ...values, bulk_grade_draft_enabled: true },
    uuid(),
  );
  expect(row).toMatchObject({ version: 1, signed_at: null, signed_by: null });
  await expect(
    loadSignedAcademicPolicy(db.asPrisma(), actor),
  ).rejects.toMatchObject({ code: 'ACADEMIC.POLICY.NOT_SIGNED' });
  await service.sign(signer, row.id, uuid());
  await expect(
    loadSignedAcademicPolicy(db.asPrisma(), actor),
  ).resolves.toMatchObject({
    id: row.id,
    version: 1,
    bulkGradeDraftEnabled: true,
  });
  await expect(
    loadSignedAcademicPolicy(db.asPrisma(), {
      ...actor,
      organizationId: uuid(),
    }),
  ).rejects.toMatchObject({ code: 'ACADEMIC.POLICY.NOT_SIGNED' });
  await expect(
    loadSignedAcademicPolicy(db.asPrisma(), { ...actor, tenantId: uuid() }),
  ).rejects.toMatchObject({ code: 'ACADEMIC.POLICY.NOT_SIGNED' });
  expect(db.rows('audit_logs').map((r) => r.action)).toEqual([
    'academic.policy.draft',
    'academic.policy.sign',
  ]);
  expect(db.rows('audit_logs')[1]).toMatchObject({
    tenant_id: actor.tenantId,
    school_id: actor.organizationId,
    resource_id: row.id,
  });
});

// Feature 15 FR-002/FR-003: each policy effect also appends one chained fact
// in its own transaction; a failed fact write rolls the effect back.
it('BP-ASSESSMENT-POLICY-001 draft and sign each append one chained MUTATION fact', async () => {
  const { db, service } = setup();
  const row = await service.draft(actor, values, uuid());
  await service.sign(signer, row.id, uuid());
  expect(
    db.rows('audit_facts').map((r) => [r.catalogue_operation_id, r.target_ref]),
  ).toEqual([
    ['academic.policy.draft', `academic_publication_policies:${row.id}`],
    ['academic.policy.sign', `academic_publication_policies:${row.id}`],
  ]);
  expect(db.rows('audit_facts')[1]).toMatchObject({
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
    fact_class: 'MUTATION',
    principal_id: signer.actorId,
    decision: 'ALLOWED',
  });
});

it('BP-ASSESSMENT-POLICY-001 a failed chained fact write rolls the draft back', async () => {
  const { db, service } = setup();
  db.$executeRaw = () =>
    Promise.reject(new Error('injected audit chain failure'));
  await expect(service.draft(actor, values, uuid())).rejects.toMatchObject({
    code: 'AUDIT.WRITE.FAILED',
  });
  expect(db.rows('academic_publication_policies')).toEqual([]);
  expect(db.rows('audit_logs')).toEqual([]);
  expect(db.rows('audit_facts')).toEqual([]);
});

it('BP-ASSESSMENT-POLICY-001 re-sign and superseded signing conflict; newer signed version supersedes prior', async () => {
  const { db, service } = setup();
  const first = await service.draft(actor, values, uuid());
  await service.sign(signer, first.id, uuid());
  await expect(service.sign(signer, first.id, uuid())).rejects.toMatchObject({
    code: 'ACADEMIC.POLICY.CONFLICT',
  });
  const second = await service.draft(actor, values, uuid());
  expect(second.version).toBe(2);
  await service.sign(signer, second.id, uuid());
  await expect(service.sign(signer, first.id, uuid())).rejects.toMatchObject({
    code: 'ACADEMIC.POLICY.CONFLICT',
  });
  expect(
    db.rows('academic_publication_policies')[0].superseded_at,
  ).toBeInstanceOf(Date);
  await expect(
    loadSignedAcademicPolicy(db.asPrisma(), actor),
  ).resolves.toMatchObject({ id: second.id });
});

it('BP-ASSESSMENT-POLICY-001 older unsigned drafts cannot replace a newer signed version', async () => {
  const { service } = setup();
  const first = await service.draft(actor, values, uuid());
  const second = await service.draft(actor, values, uuid());
  await service.sign(signer, second.id, uuid());
  await expect(service.sign(signer, first.id, uuid())).rejects.toMatchObject({
    code: 'ACADEMIC.POLICY.CONFLICT',
  });
});

it.each(['moderation_required', 'appeal_enabled'] as const)(
  'BP-ASSESSMENT-POLICY-001 refuses unavailable v1 stage %s before persistence and at signing',
  async (stage) => {
    const { db, service } = setup();
    await expect(
      service.draft(actor, { ...values, [stage]: true }, uuid()),
    ).rejects.toMatchObject({ code: 'ACADEMIC.POLICY.STAGE_UNAVAILABLE_V1' });
    expect(db.tables).toEqual({});
    const row = await service.draft(actor, values, uuid());
    db.rows('academic_publication_policies')[0][stage] = true;
    await expect(service.sign(signer, row.id, uuid())).rejects.toMatchObject({
      code: 'ACADEMIC.POLICY.STAGE_UNAVAILABLE_V1',
    });
    expect(db.rows('audit_logs')).toHaveLength(1);
  },
);

it('BP-ASSESSMENT-POLICY-001 cross-school and cross-tenant ids return the same 404 as unknown', async () => {
  const { service } = setup();
  const row = await service.draft(actor, values, uuid());
  for (const [who, id] of [
    [{ ...signer, organizationId: uuid() }, row.id],
    [{ ...signer, tenantId: uuid() }, row.id],
    [signer, uuid()],
  ] as const) {
    await expect(service.sign(who, id, uuid())).rejects.toMatchObject({
      status: 404,
      code: 'ACADEMIC.POLICY.NOT_FOUND',
    });
  }
});

it('BP-ASSESSMENT-POLICY-001 two concurrent draft signs have exactly one winner and one current policy', async () => {
  const { db, service } = setup();
  const first = await service.draft(actor, values, uuid());
  const second = await service.draft(actor, values, uuid());
  const results = await Promise.allSettled([
    service.sign(signer, first.id, uuid()),
    service.sign(signer, second.id, uuid()),
  ]);
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  expect(results.filter((r) => r.status === 'rejected')).toEqual([
    expect.objectContaining({
      reason: expect.objectContaining({ code: 'ACADEMIC.POLICY.CONFLICT' }),
    }),
  ]);
  expect(
    db
      .rows('academic_publication_policies')
      .filter((r) => r.signed_at && !r.superseded_at),
  ).toHaveLength(1);
  expect(
    db.rows('audit_logs').filter((r) => r.action === 'academic.policy.sign'),
  ).toHaveLength(1);
});

it('BP-ASSESSMENT-POLICY-001 current administrator grant admits only the profile school; teacher is 403', async () => {
  const store = grantStoreFake();
  const db = Object.assign(new FakeAcademicDb(), store);
  seedGrant(store, {
    principal_id: ADMIN,
    role: 'school_administrator',
    granted_by: STAFF,
  });
  store.profiles.rows.find((r) => r.id === ADMIN)!.organization_id = SCHOOL_A;
  const request = (sub: string) =>
    Object.assign({ user: { sub, tenant_id: TENANT_A } });
  await expect(
    admitAcademicPolicy(db.asPrisma(), request(ADMIN)),
  ).resolves.toMatchObject({ tenantId: TENANT_A, organizationId: SCHOOL_A });
  seedGrant(store, { principal_id: STAFF, role: 'teacher', granted_by: ADMIN });
  await expect(
    admitAcademicPolicy(db.asPrisma(), request(STAFF)),
  ).rejects.toMatchObject({ status: 403 });
  store.profiles.rows.find((r) => r.id === ADMIN)!.organization_id = SCHOOL_A2;
  await expect(
    admitAcademicPolicy(db.asPrisma(), request(ADMIN)),
  ).rejects.toMatchObject({ status: 403 });
});

it('BP-ASSESSMENT-POLICY-001 DTO requires explicit typed values and null v1 appeal metadata', async () => {
  expect(
    await validate(
      Object.assign(new AcademicPublicationPolicyDraftDto(), values),
    ),
  ).toEqual([]);
  expect(
    await validate(new AcademicPublicationPolicyDraftDto()),
  ).not.toHaveLength(0);
  expect(
    await validate(
      Object.assign(new AcademicPublicationPolicyDraftDto(), values, {
        moderation_required: 'false',
      }),
    ),
  ).not.toHaveLength(0);
  const { service } = setup();
  await expect(
    service.draft(actor, { ...values, appeal_window_days: 7 }, uuid()),
  ).rejects.toMatchObject({ code: 'ACADEMIC.POLICY.STAGE_UNAVAILABLE_V1' });
});
