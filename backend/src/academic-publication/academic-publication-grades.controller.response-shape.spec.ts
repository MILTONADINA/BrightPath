import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicPublicationGradesController } from './academic-publication-grades.controller';
import { shapeSchool } from './academic-publication-shape.spec-helper';
import {
  ASSESSMENT,
  LEARNER_A,
  LEARNER_B,
  TEACHER,
  actorFor,
  uuid,
} from './academic-publication.spec-helper';
import { GradeDraftService } from './grade-draft.service';
import { GradeSubmissionService } from './grade-submission.service';

/** INV-CONTRACT-023: draft save and cohort submit publish what their services return. */
describe('INV-CONTRACT-023 grade draft and submission responses match their published DTOs', () => {
  afterEach(() => jest.restoreAllMocks());

  it('saveDraft and submit: a blank draft, an entered draft, a replay and the submitted cohort', async () => {
    const { prisma } = shapeSchool();
    const drafts = new GradeDraftService(prisma);
    const save = (
      learner: string,
      intent: string,
      value: string | null,
      base: number | null,
    ) =>
      drafts.saveDraft(
        actorFor(TEACHER, OPS.GRADE_DRAFT_SAVE),
        ASSESSMENT,
        learner,
        {
          intent_id: intent,
          base_version: base,
          value,
          drafted_max_value: '100',
        },
      );
    const blank = await save(LEARNER_A, uuid(), null, null);
    const intentA = uuid();
    const entered = await save(LEARNER_A, intentA, '62.5', blank.version);
    const replay = await save(LEARNER_A, intentA, '62.5', blank.version);
    const other = await save(LEARNER_B, uuid(), '48', null);
    expect(blank.value).toBeNull();
    expect(entered.value).toBe('62.5');
    const submissions = new GradeSubmissionService(prisma);
    const submitRequest = {
      intent_id: uuid(),
      assessment_id: ASSESSMENT,
      base_versions: [
        { learner_id: LEARNER_A, version: entered.version },
        { learner_id: LEARNER_B, version: other.version },
      ],
    };
    const submit = () =>
      submissions.submit(actorFor(TEACHER, OPS.GRADE_SUBMIT), submitRequest);
    const submitted = await submit();
    const resubmitted = await submit();
    expect(submitted.versions).toHaveLength(2);
    const mismatches = [
      ...[blank, entered, replay, other].flatMap((body) =>
        routeResponseMismatches(
          AcademicPublicationGradesController,
          'saveDraft',
          body,
        ),
      ),
      ...[submitted, resubmitted].flatMap((body) =>
        routeResponseMismatches(
          AcademicPublicationGradesController,
          'submit',
          body,
        ),
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
