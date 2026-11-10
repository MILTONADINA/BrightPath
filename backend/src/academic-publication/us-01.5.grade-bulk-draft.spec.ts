import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_A,
  TEACHER,
  actorFor,
  allowAssignment,
  driveLifecycle,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeBulkDraftService } from './grade-bulk-draft.service';
import { GradeDraftService } from './grade-draft.service';

/** US-01.5: a bulk change stays a reversible draft before submission. */
describe('US-01.5 apply an explicitly confirmed bulk grade-draft transformation', () => {
  it('can be reversed by a further draft before submission', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db, { bulk_grade_draft_enabled: true });
    allowAssignment();
    await driveLifecycle(db, 'DRAFT', '30');
    const bulk = new GradeBulkDraftService(db.asPrisma());
    const entries = [{ learner_id: LEARNER_A, value: '50' }];
    const preview = await bulk.preview(actorFor(TEACHER), ASSESSMENT, {
      entries,
    });
    await bulk.confirm(
      actorFor(TEACHER, OPS.GRADE_BULK_DRAFT_CONFIRM),
      ASSESSMENT,
      {
        intent_id: uuid(),
        preview_digest: preview.preview_digest,
        entries,
      },
    );
    const undo = await new GradeDraftService(db.asPrisma()).saveDraft(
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
    expect(undo).toMatchObject({ version: 3, value: '30', state: 'DRAFT' });
    jest.restoreAllMocks();
  });
});
