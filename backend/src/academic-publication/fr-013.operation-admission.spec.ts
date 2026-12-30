import {
  ACADEMIC_PUBLICATION_GRANTS,
  ACADEMIC_PUBLICATION_OPERATIONS as OPS,
  ACADEMIC_PUBLICATION_PROFILE_DENIED,
  isAcademicPublicationGranted,
} from '../common/capabilities/academic-publication.capabilities';
import { admitAcademicOperation } from './academic-publication-actor.helper';
import {
  FakeAcademicDb,
  SCHOOL,
  TEACHER,
  TENANT,
} from './academic-publication.spec-helper';

/** FR-013 (BP-RELEASE-AC-001, LB-05): catalogue operation ids, deny-by-default, bulk denied. */
describe('FR-013 operation admission', () => {
  const req = () =>
    ({
      user: { sub: TEACHER, tenant_id: TENANT },
      authorizedRoles: ['teacher', 'admin', 'principal'],
      organizationScope: { tenantWide: true, organizationIds: [] },
    }) as never;

  it('names every operation with a catalogue id and grants none by default', () => {
    expect(Object.values(OPS).length).toBeGreaterThan(0);
    for (const op of Object.values(OPS)) {
      expect(op).toMatch(/^academic-publication\./);
      expect(ACADEMIC_PUBLICATION_GRANTS[op]).toEqual([]);
      expect(
        isAcademicPublicationGranted(op, ['admin', 'principal', 'teacher']),
      ).toBe(false);
    }
  });

  it('denies attendance bulk and grade bulk draft before any domain read', async () => {
    const db = new FakeAcademicDb();
    const spy = jest.spyOn(
      db as never as { $transaction: () => void },
      '$transaction',
    );
    for (const op of ACADEMIC_PUBLICATION_PROFILE_DENIED) {
      await expect(
        admitAcademicOperation(db.asPrisma(), req(), op),
      ).rejects.toMatchObject({
        code: 'RELEASE.OPERATION.DISABLED',
      });
    }
    expect([...ACADEMIC_PUBLICATION_PROFILE_DENIED]).toEqual(
      expect.arrayContaining([
        OPS.ATTENDANCE_BULK_MARK,
        OPS.GRADE_BULK_DRAFT_PREVIEW,
        OPS.GRADE_BULK_DRAFT_CONFIRM,
      ]),
    );
    expect(spy).not.toHaveBeenCalled();
  });

  it('refuses an enabled-profile operation whose capability is not granted', async () => {
    const db = new FakeAcademicDb();
    db.tables.profiles = [
      {
        id: TEACHER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        school_id: null,
      },
    ];
    await expect(
      admitAcademicOperation(db.asPrisma(), req(), OPS.GRADE_DRAFT_SAVE),
    ).rejects.toMatchObject({
      code: 'ACADEMIC.CAPABILITY.NOT_GRANTED',
    });
  });

  it('builds a frozen per-request snapshot when a grant exists', async () => {
    const db = new FakeAcademicDb();
    db.tables.profiles = [
      {
        id: TEACHER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        school_id: null,
      },
    ];
    // GRANT-REV-F8: the granted organization is an active leaf school.
    db.tables.organizations = [
      {
        id: SCHOOL,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
    ];
    // OWNER-GRANT-001: the grant is a CURRENT teacher role grant in the store.
    db.tables.access_grants = [
      {
        id: '88888888-8888-4888-8888-888888888881',
        tenant_id: TENANT,
        scope_kind: 'SCHOOL',
        organization_id: SCHOOL,
        principal_id: TEACHER,
        role: 'teacher',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 86_400_000),
        effective_to: null,
      },
    ];
    const actor = await admitAcademicOperation(
      db.asPrisma(),
      req(),
      OPS.GRADE_DRAFT_SAVE,
    );
    expect(actor).toMatchObject({
      tenantId: TENANT,
      organizationId: SCHOOL,
      actorId: TEACHER,
    });
    expect(Object.isFrozen(actor)).toBe(true);
    expect(Object.isFrozen(actor.roles)).toBe(true);
    expect(actor.roles).toEqual(['teacher']);
  });
});
