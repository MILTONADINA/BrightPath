/**
 * PPS-2/PPS-5 (audit J004, finding F8 and the F4 sibling sweep): guards that a
 * second mechanism also backs, so only a test aimed at each one fails when it is
 * removed.
 */
import { ErrorCode } from '../../common/errors';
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

it('signing an already signed policy is a conflict, whoever asks', async () => {
  const { service } = setup();
  const row = await service.draft(drafter, values, uuid());
  await service.sign(signer, row.id, uuid());
  await expect(service.sign(drafter, row.id, uuid())).rejects.toMatchObject({
    code: ErrorCode.ACADEMIC_POLICY_CONFLICT,
  });
});

it('a signature that lands after the read is never overwritten', async () => {
  const { service } = setup();
  const row = await service.draft(drafter, values, uuid());
  // The fake database has no isolation: both calls read the row unsigned, so
  // only the predicate on the signing update stands between them.
  const outcomes = await Promise.allSettled([
    service.sign(signer, row.id, uuid()),
    service.sign({ ...signer, actorId: uuid() }, row.id, uuid()),
  ]);
  expect(outcomes).toMatchObject([
    { status: 'fulfilled' },
    {
      status: 'rejected',
      reason: { code: ErrorCode.ACADEMIC_POLICY_CONFLICT },
    },
  ]);
});

it('a replay never reads a row outside the actor school', async () => {
  const { db, service } = setup();
  const key = uuid();
  await service.draft(drafter, values, key);
  const elsewhere = await service.draft(
    { ...drafter, organizationId: uuid() },
    values,
    uuid(),
  );
  db.rows('academic_publication_intents')[0].result_ref = elsewhere.id;
  await expect(service.draft(drafter, values, key)).rejects.toThrow(
    'academic_publication_policies not found',
  );
});

it('signing in one tenant leaves another tenant in force', async () => {
  const { service } = setup();
  // The same school id in both, so only the tenant predicate separates them.
  const elsewhere = { tenantId: uuid() };
  const there = await service.draft(
    { ...drafter, ...elsewhere },
    values,
    uuid(),
  );
  await service.sign({ ...signer, ...elsewhere }, there.id, uuid());
  const first = await service.draft(drafter, values, uuid());
  await service.sign(signer, first.id, uuid());
  await expect(
    service.current({ ...signer, ...elsewhere }),
  ).resolves.toMatchObject({
    policy: { id: there.id, superseded_at: null },
  });
});

it.each([
  ['school', { organizationId: uuid() }],
  ['tenant', { tenantId: uuid() }],
])('version numbers do not count another %s drafts', async (_label, scope) => {
  const { service } = setup();
  await service.draft({ ...drafter, ...scope }, values, uuid());
  await expect(service.draft(drafter, values, uuid())).resolves.toMatchObject({
    version: 1,
  });
});
