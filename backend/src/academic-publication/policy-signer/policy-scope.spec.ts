/**
 * Tenant and school isolation of the policy writes (CLAUDE.md rule 8; the
 * backend bypasses row security, so the predicate is the only boundary).
 * Foreign rows share either the tenant or the school id with the caller, so
 * dropping one half of a predicate is seen as well as dropping both.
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

const FOREIGN = [
  { tenant_id: drafter.tenantId, organization_id: uuid() },
  { tenant_id: uuid(), organization_id: drafter.organizationId },
];

function setup() {
  const db = new FakeAcademicDb();
  return { db, service: new AcademicPublicationPolicyService(db.asPrisma()) };
}
const policies = (db: FakeAcademicDb) =>
  db.rows('academic_publication_policies');
/** Read after the effect: a committed or rolled back run replaces the rows. */
const foreignRows = (db: FakeAcademicDb) =>
  policies(db).filter((row) =>
    FOREIGN.some(
      (scope) =>
        row.tenant_id === scope.tenant_id &&
        row.organization_id === scope.organization_id,
    ),
  );

describe('another school or tenant is untouched by drafting and signing', () => {
  const signedElsewhere = () =>
    FOREIGN.map((scope) => ({
      id: uuid(),
      ...scope,
      version: 9,
      ...values,
      signed_at: new Date(),
      signed_by: uuid(),
      superseded_at: null,
    }));

  it('leaves their signed policies current when this school signs', async () => {
    const { db, service } = setup();
    db.tables.academic_publication_policies = signedElsewhere();

    const row = await service.draft(drafter, values, uuid());
    await service.sign(signer, row.id, uuid());

    expect(foreignRows(db).map((r) => r.superseded_at)).toEqual([null, null]);
  });

  it('neither numbers this school drafts after theirs nor conflicts with them', async () => {
    const { db, service } = setup();
    db.tables.academic_publication_policies = signedElsewhere();

    const row = await service.draft(drafter, values, uuid());

    expect(row.version).toBe(1);
    await expect(service.sign(signer, row.id, uuid())).resolves.toMatchObject({
      signed_by: signer.actorId,
    });
  });
});

/**
 * The predicates behind an earlier scoped read of the same id. PostgreSQL keeps
 * ids unique; the shared id here only makes the second predicate observable.
 */
describe('a row of another school or tenant with the same id', () => {
  const sameId = (id: string) =>
    FOREIGN.map((scope) => ({
      id,
      ...scope,
      version: 1,
      ...values,
      drafted_by: uuid(),
      signed_at: null,
      signed_by: null,
      superseded_at: null,
    }));

  it('is not signed by the final signing update', async () => {
    const { db, service } = setup();
    const row = await service.draft(drafter, values, uuid());
    db.tables.academic_publication_policies = [
      ...policies(db),
      ...sameId(row.id),
    ];

    await expect(service.sign(signer, row.id, uuid())).resolves.toMatchObject({
      signed_by: signer.actorId,
    });
    expect(foreignRows(db).map((r) => r.signed_at)).toEqual([null, null]);
  });

  it.each([0, 1])(
    'is never the answer to a replayed intent (foreign row %i)',
    async (index) => {
      const { db, service } = setup();
      const key = uuid();
      const row = await service.draft(drafter, values, key);
      db.tables.academic_publication_policies = [
        sameId(row.id)[index],
        ...policies(db),
      ];

      await expect(service.draft(drafter, values, key)).resolves.toMatchObject({
        tenant_id: drafter.tenantId,
        organization_id: drafter.organizationId,
        drafted_by: drafter.actorId,
      });
    },
  );
});
