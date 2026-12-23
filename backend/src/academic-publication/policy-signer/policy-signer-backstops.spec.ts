/**
 * PPS-1..PPS-5 (J004, AC7): guards that sit behind another guard, so only the
 * state each one exists for shows that it is there.
 */
import { loadSignedAcademicPolicy } from '../academic-publication-policy.helper';
import { AcademicPublicationPolicyService } from '../academic-publication-policy.service';
import {
  FakeAcademicDb,
  actorFor,
  TEACHER,
  uuid,
} from '../academic-publication.spec-helper';

const drafter = actorFor(TEACHER);
const signer = { ...drafter, actorId: uuid() };
const values = {
  moderation_required: false,
  appeal_enabled: false,
  appeal_window_days: null,
  appeal_evidence_minimum: null,
  bulk_attendance_enabled: false,
  bulk_grade_draft_enabled: false,
};

function setup() {
  const db = new FakeAcademicDb();
  return { db, service: new AcademicPublicationPolicyService(db.asPrisma()) };
}
const policies = (db: FakeAcademicDb) =>
  db.rows('academic_publication_policies');

const elsewhere = [
  ['school', { organizationId: uuid() }],
  ['tenant', { tenantId: uuid() }],
] as const;

it.each(elsewhere)(
  'another %s numbers its own policy versions from one',
  async (_label, scope) => {
    const { service } = setup();
    await service.draft(drafter, values, uuid());
    await service.draft(drafter, values, uuid());
    await expect(
      service.draft({ ...drafter, ...scope }, values, uuid()),
    ).resolves.toMatchObject({ version: 1 });
  },
);

it('a newer signed policy of another tenant neither blocks nor is superseded', async () => {
  const { service } = setup();
  const other = { tenantId: uuid() };
  await service.draft({ ...drafter, ...other }, values, uuid());
  const theirs = await service.draft(
    { ...drafter, ...other },
    values,
    uuid(),
  );
  await service.sign({ ...signer, ...other }, theirs.id, uuid());
  const mine = await service.draft(drafter, values, uuid());
  await expect(service.sign(signer, mine.id, uuid())).resolves.toMatchObject({
    signed_by: signer.actorId,
  });
  await expect(
    service.current({ ...signer, ...other }),
  ).resolves.toMatchObject({
    policy: { id: theirs.id, superseded_at: null },
  });
});

it('a later signature does not move when an older version was superseded', async () => {
  const { db, service } = setup();
  for (let version = 1; version <= 2; version += 1) {
    const row = await service.draft(drafter, values, uuid());
    await service.sign(signer, row.id, uuid());
  }
  const replacedAt = policies(db)[0].superseded_at;
  const third = await service.draft(drafter, values, uuid());
  await service.sign(signer, third.id, uuid());
  expect(policies(db)[0].superseded_at).toBe(replacedAt);
});

it('a superseded version does not block the draft the pending read offers', async () => {
  const { db, service } = setup();
  const older = await service.draft(drafter, values, uuid());
  const newer = await service.draft(drafter, values, uuid());
  await service.sign(signer, newer.id, uuid());
  policies(db)[1].superseded_at = new Date();
  await expect(service.pendingDraft(signer)).resolves.toMatchObject({
    draft: { id: older.id },
  });
  await expect(service.sign(signer, older.id, uuid())).resolves.toMatchObject({
    signed_by: signer.actorId,
  });
});

it('the dependent-operation reader never picks a superseded version', async () => {
  const { db, service } = setup();
  const older = await service.draft(drafter, values, uuid());
  await service.sign(signer, older.id, uuid());
  policies(db).push({
    ...policies(db)[0],
    id: uuid(),
    version: 2,
    superseded_at: new Date(),
  });
  await expect(
    loadSignedAcademicPolicy(db.asPrisma(), signer),
  ).resolves.toMatchObject({ id: older.id, version: 1 });
});

it('a signed row with no recorded drafter is a conflict, not a redraft request', async () => {
  const { db, service } = setup();
  const row = await service.draft(drafter, values, uuid());
  Object.assign(policies(db)[0], {
    drafted_by: null,
    signed_at: new Date(),
    signed_by: uuid(),
  });
  await expect(service.sign(signer, row.id, uuid())).rejects.toMatchObject({
    code: 'ACADEMIC.POLICY.CONFLICT',
  });
});

it.each([
  ['signed', 'signed_at', new Date()],
  ['superseded', 'superseded_at', new Date()],
  ['moved to another school', 'organization_id', uuid()],
  ['moved to another tenant', 'tenant_id', uuid()],
])(
  'a row %s between the lookup and the signing update is not signed',
  async (_label, column, changed) => {
    const { db, service } = setup();
    const row = await service.draft(drafter, values, uuid());
    const commit = db.$transaction.bind(db);
    db.$transaction = (effect) =>
      commit(() =>
        effect(
          new Proxy(db, {
            get: (target, name, receiver): unknown => {
              const table: unknown = Reflect.get(target, name, receiver);
              if (name !== 'academic_publication_policies') return table;
              const real = target.asPrisma().academic_publication_policies;
              return {
                ...Object.assign({}, table),
                updateMany: (
                  args: Parameters<typeof real.updateMany>[0],
                ): unknown => {
                  // Another transaction lands just before the signing update.
                  if ('signed_by' in args.data)
                    policies(db)[0][column] = changed;
                  return real.updateMany(args);
                },
              };
            },
          }),
        ),
      );
    await expect(service.sign(signer, row.id, uuid())).rejects.toMatchObject({
      code: 'ACADEMIC.POLICY.CONFLICT',
    });
  },
);

it.each([
  ['school', 'organization_id'],
  ['tenant', 'tenant_id'],
])(
  'a replay never returns a policy row of another %s',
  async (_label, column) => {
    const { db, service } = setup();
    const key = uuid();
    await service.draft(drafter, values, key);
    // An intent can only point outside its scope if stored data is wrong.
    policies(db)[0][column] = uuid();
    await expect(service.draft(drafter, values, key)).rejects.toThrow(
      'academic_publication_policies not found',
    );
  },
);
