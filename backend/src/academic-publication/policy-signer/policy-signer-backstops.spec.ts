/**
 * PPS-1..PPS-5 (J004, AC7): guards that sit behind another guard, so only the
 * state each one exists for shows that it is there.
 */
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
  ['signed', 'signed_at'],
  ['superseded', 'superseded_at'],
])(
  'a row %s between the lookup and the signing update is not signed again',
  async (_label, column) => {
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
                    policies(db)[0][column] = new Date();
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
