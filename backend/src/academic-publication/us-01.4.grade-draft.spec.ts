import {
  ASSESSMENT,
  FakeAcademicDb,
  LEARNER_B,
  TEACHER,
  actorFor,
  allowAssignment,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { GradeDraftService } from './grade-draft.service';

/** US-01.4: drafts never publish; stale and scale-changed drafts conflict. */
describe('US-01.4 save an authorized grade draft with exact provenance', () => {
  it('keeps both versions on a replayed offline draft and publishes nothing', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const service = new GradeDraftService(db.asPrisma());
    const actor = actorFor(TEACHER, OPS.GRADE_DRAFT_SAVE);
    await service.saveDraft(actor, ASSESSMENT, LEARNER_B, {
      intent_id: uuid(),
      base_version: null,
      value: '10',
      drafted_max_value: '100',
    });
    await expect(
      service.saveDraft(actor, ASSESSMENT, LEARNER_B, {
        intent_id: uuid(),
        base_version: null,
        value: '12',
        drafted_max_value: '100',
      }),
    ).rejects.toMatchObject({ code: 'GRADE.VERSION.STALE_BASE' });
    expect(db.rows('grade_conflicts')).toHaveLength(1);
    expect(db.rows('grade_publications')).toHaveLength(0);
    expect(db.rows('grade_current_projections')).toHaveLength(0);
    jest.restoreAllMocks();
  });
});
