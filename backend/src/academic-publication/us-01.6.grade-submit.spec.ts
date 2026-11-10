import {
  FakeAcademicDb,
  allowAssignment,
  driveLifecycle,
  seedSchool,
} from './academic-publication.spec-helper';
import { GradeSubmissionService } from './grade-submission.service';

/** US-01.6: a submission never skips review or exposes the grade. */
describe('US-01.6 submit a draft for the configured next review state', () => {
  it('moves complete drafts to SUBMITTED without publishing', async () => {
    const db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    const ids = await driveLifecycle(db, 'SUBMITTED');
    const states = db
      .rows('grade_versions')
      .filter((r) => Object.values(ids).includes(r.id as string));
    expect(states.every((r) => r.state === 'SUBMITTED')).toBe(true);
    expect(db.rows('grade_current_projections')).toHaveLength(0);
    expect(GradeSubmissionService).toBeDefined();
    jest.restoreAllMocks();
  });
});
