import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { ACADEMIC_PUBLICATION_PROFILE_DENIED } from '../common/capabilities/academic-publication.capabilities';
import { GradeBulkDraftService } from './grade-bulk-draft.service';

/** FR-005 (BP-GRADE-BULK-DRAFT-001): unavailable unless approved; exact preview. */
describe('FR-005 bulk grade draft', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is profile-denied in FIRST_SCHOOL_PORTAL_V1', () => {
    expect(
      ACADEMIC_PUBLICATION_PROFILE_DENIED.has(OPS.GRADE_BULK_DRAFT_PREVIEW),
    ).toBe(true);
    expect(
      ACADEMIC_PUBLICATION_PROFILE_DENIED.has(OPS.GRADE_BULK_DRAFT_CONFIRM),
    ).toBe(true);
  });

  it('is disabled when the signed policy does not approve it', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    await expect(
      new GradeBulkDraftService(db.asPrisma()).preview(
        actorFor(TEACHER),
        ASSESSMENT,
        {
          entries: [{ learner_id: LEARNER_A, value: '1' }],
        },
      ),
    ).rejects.toMatchObject({ code: 'GRADE.STAGE.DISABLED' });
  });

  describe('when approved', () => {
    let db: FakeAcademicDb;
    let service: GradeBulkDraftService;
    beforeEach(() => {
      db = new FakeAcademicDb();
      seedSchool(db, { bulk_grade_draft_enabled: true });
      allowAssignment();
      service = new GradeBulkDraftService(db.asPrisma());
    });

    it('previews exact before/after values and never turns a blank into zero', async () => {
      await driveLifecycle(db, 'DRAFT', '30');
      const preview = await service.preview(actorFor(TEACHER), ASSESSMENT, {
        entries: [
          { learner_id: LEARNER_A, value: '35' },
          { learner_id: LEARNER_B, value: null },
        ],
      });
      expect(preview.changes).toEqual([
        { learner_id: LEARNER_A, base_version: 1, before: '30', after: '35' },
      ]);
    });

    it('applies drafts on confirm and refuses a stale preview', async () => {
      await driveLifecycle(db, 'DRAFT', '30');
      const entries = [{ learner_id: LEARNER_A, value: '35' }];
      const preview = await service.preview(actorFor(TEACHER), ASSESSMENT, {
        entries,
      });
      const done = await service.confirm(
        actorFor(TEACHER, OPS.GRADE_BULK_DRAFT_CONFIRM),
        ASSESSMENT,
        {
          intent_id: uuid(),
          preview_digest: preview.preview_digest,
          entries,
        },
      );
      expect(done.versions).toHaveLength(1);
      expect(done.versions[0]).toMatchObject({
        state: 'DRAFT',
        source: 'BULK_DRAFT',
        value: '35',
      });
      await expect(
        service.confirm(
          actorFor(TEACHER, OPS.GRADE_BULK_DRAFT_CONFIRM),
          ASSESSMENT,
          {
            intent_id: uuid(),
            preview_digest: preview.preview_digest,
            entries,
          },
        ),
      ).rejects.toMatchObject({ code: 'GRADE.BULK.PREVIEW_STALE' });
    });
  });
});
