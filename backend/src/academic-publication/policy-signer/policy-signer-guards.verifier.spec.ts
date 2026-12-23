/**
 * VERIFIER (J004, AC7): guards the change relies on that no builder test fails
 * without. Each passes on 31520e0df6 and fails when its guard is removed.
 */
import { isProvenNoEffect } from '../../common/errors/proven-no-effect-conflict.exception';
import { AcademicPublicationPolicyService } from '../academic-publication-policy.service';
import {
  FakeAcademicDb,
  actorFor,
  TEACHER,
  uuid,
} from '../academic-publication.spec-helper';
import { policyIntentId } from './policy-intent.helper';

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

it('signing at one school leaves another school of the tenant in force', async () => {
  const { service } = setup();
  const elsewhere = { organizationId: uuid() };
  const there = await service.draft(
    { ...drafter, ...elsewhere },
    values,
    uuid(),
  );
  await service.sign({ ...signer, ...elsewhere }, there.id, uuid());
  const here = await service.draft(drafter, values, uuid());
  await service.sign(signer, here.id, uuid());
  await expect(
    service.current({ ...signer, ...elsewhere }),
  ).resolves.toMatchObject({
    policy: { id: there.id, superseded_at: null },
  });
});

it.each([
  ['school', { organizationId: uuid() }],
  ['tenant', { tenantId: uuid() }],
])('the same key in another %s is a new request', async (_label, scope) => {
  const { db, service } = setup();
  const key = uuid();
  const first = await service.draft(drafter, values, key);
  const second = await service.draft({ ...drafter, ...scope }, values, key);
  expect(second.id).not.toBe(first.id);
  expect(db.rows('academic_publication_policies')).toHaveLength(2);
});

it('the same key by the same person on the other operation is a new request', async () => {
  const { service } = setup();
  const theirs = await service.draft(drafter, values, uuid());
  const key = uuid();
  await service.draft(signer, values, key);
  // The signer's own newer draft does not block signing the older one.
  await expect(service.sign(signer, theirs.id, key)).resolves.toMatchObject({
    signed_by: signer.actorId,
  });
});

it.each([
  ['SELF_SIGN_FORBIDDEN', drafter, false],
  ['DRAFTER_UNRECORDED', signer, true],
])(
  'the %s refusal releases the Idempotency-Key reservation',
  async (code, who, erase) => {
    const { db, service } = setup();
    const row = await service.draft(drafter, values, uuid());
    if (erase) db.rows('academic_publication_policies')[0].drafted_by = null;
    const error: unknown = await service
      .sign(who, row.id, uuid())
      .catch((caught: unknown) => caught);
    expect(error).toMatchObject({
      response: { code: `ACADEMIC.POLICY.${code}` },
    });
    expect(isProvenNoEffect(error)).toBe(true);
  },
);

it('one key in two letter cases is one intent', () => {
  const key = uuid();
  expect(policyIntentId({ 'idempotency-key': key.toUpperCase() })).toBe(
    policyIntentId({ 'idempotency-key': key }),
  );
});
