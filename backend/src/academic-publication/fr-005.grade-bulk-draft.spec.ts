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
import { GradeDraftService } from './grade-draft.service';

/** FR-005 (BP-GRADE-BULK-DRAFT-001): unavailable unless approved; exact preview. */
describe('FR-005 bulk grade draft', () => {
  afterEach(() => jest.restoreAllMocks());

  it('BP-GRADE-BULK-DRAFT-001 FR-005: is profile-denied in FIRST_SCHOOL_PORTAL_V1', () => {
    expect(
      ACADEMIC_PUBLICATION_PROFILE_DENIED.has(OPS.GRADE_BULK_DRAFT_PREVIEW),
    ).toBe(true);
    expect(
      ACADEMIC_PUBLICATION_PROFILE_DENIED.has(OPS.GRADE_BULK_DRAFT_CONFIRM),
    ).toBe(true);
  });

  it('BP-GRADE-BULK-DRAFT-001 FR-005: is disabled when the signed policy does not approve it', async () => {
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

    it('BP-GRADE-BULK-DRAFT-001 FR-005: previews exact before/after values and never turns a blank into zero', async () => {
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

    it('BP-GRADE-BULK-DRAFT-001 FR-005: applies drafts on confirm and refuses a stale preview', async () => {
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
    const confirmWith = (over: Record<string, unknown>) =>
      service.confirm(
        actorFor(TEACHER, OPS.GRADE_BULK_DRAFT_CONFIRM),
        ASSESSMENT,
        {
          intent_id: uuid(),
          entries: [],
          preview_digest: 'x',
          ...over,
        } as never,
      );

    it('BP-GRADE-BULK-DRAFT-001 FR-005: a preview writes nothing and confirm without the matching digest is refused', async () => {
      await driveLifecycle(db, 'DRAFT', '30');
      const before = db.rows('grade_versions').length;
      const entries = [{ learner_id: LEARNER_A, value: '35' }];
      const preview = await service.preview(actorFor(TEACHER), ASSESSMENT, {
        entries,
      });
      expect(db.rows('grade_versions')).toHaveLength(before);
      await expect(
        confirmWith({ entries, preview_digest: 'not-the-digest' }),
      ).rejects.toMatchObject({ code: 'GRADE.BULK.PREVIEW_STALE' });
      await expect(
        confirmWith({
          entries: [{ learner_id: LEARNER_A, value: '36' }],
          preview_digest: preview.preview_digest,
        }),
      ).rejects.toMatchObject({ code: 'GRADE.BULK.PREVIEW_STALE' });
      expect(db.rows('grade_versions')).toHaveLength(before);
    });

    it('BP-GRADE-BULK-DRAFT-001 FR-005: a concurrent edit after the preview refuses the confirm', async () => {
      await driveLifecycle(db, 'DRAFT', '30');
      const entries = [{ learner_id: LEARNER_A, value: '35' }];
      const preview = await service.preview(actorFor(TEACHER), ASSESSMENT, {
        entries,
      });
      await new GradeDraftService(db.asPrisma()).saveDraft(
        actorFor(TEACHER),
        ASSESSMENT,
        LEARNER_A,
        {
          intent_id: uuid(),
          base_version: 1,
          value: '31',
          drafted_max_value: '100',
        },
      );
      const count = db.rows('grade_versions').length;
      await expect(
        confirmWith({ entries, preview_digest: preview.preview_digest }),
      ).rejects.toMatchObject({ code: 'GRADE.BULK.PREVIEW_STALE' });
      expect(db.rows('grade_versions')).toHaveLength(count);
    });

    it('BP-GRADE-BULK-DRAFT-001 FR-005: refuses an off-roster learner and an out-of-range value', async () => {
      await driveLifecycle(db, 'DRAFT', '30');
      await expect(
        service.preview(actorFor(TEACHER), ASSESSMENT, {
          entries: [{ learner_id: uuid(), value: '5' }],
        }),
      ).rejects.toMatchObject({ code: 'GRADE.LEARNER.NOT_ON_ROSTER' });
      await expect(
        service.preview(actorFor(TEACHER), ASSESSMENT, {
          entries: [{ learner_id: LEARNER_A, value: '101' }],
        }),
      ).rejects.toMatchObject({ code: 'GRADE.VALUE.OUT_OF_RANGE' });
    });

    it('BP-GRADE-BULK-DRAFT-001 FR-005: bulk changes stay reversible before commit (prior value restorable, history kept)', async () => {
      await driveLifecycle(db, 'DRAFT', '30');
      const entries = [{ learner_id: LEARNER_A, value: '35' }];
      const preview = await service.preview(actorFor(TEACHER), ASSESSMENT, {
        entries,
      });
      await confirmWith({ entries, preview_digest: preview.preview_digest });
      const restored = await new GradeDraftService(db.asPrisma()).saveDraft(
        actorFor(TEACHER),
        ASSESSMENT,
        LEARNER_A,
        {
          intent_id: uuid(),
          base_version: 2,
          value: '30',
          drafted_max_value: '100',
        },
      );
      expect(restored).toMatchObject({
        state: 'DRAFT',
        version: 3,
        value: '30',
      });
      expect(
        db
          .rows('grade_versions')
          .filter((r) => r.learner_id === LEARNER_A)
          .map((r) => String(r.value)),
      ).toEqual(['30', '35', '30']);
      expect(db.rows('grade_publications')).toHaveLength(0);
    });
  });
});
