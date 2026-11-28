import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { LmsQuizAuthoringService } from './lms-quiz-authoring.service';
import { LmsQuizModelController } from './lms-quiz-model.controller';
import {
  CLASS_7A,
  QuizWorld,
  SUBJECT_X,
  USER_TEACHER,
  createDraft,
  serviceDriver,
  trueFalse,
} from './lms-quiz-acceptance.spec-helper';

/** INV-CONTRACT-023: quiz authoring routes publish what their services return. */
const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(LmsQuizModelController, handler, body).map(
    (problem) => `${handler}: ${problem}`,
  );

describe('INV-CONTRACT-023 quiz authoring responses match their published DTOs', () => {
  let world: QuizWorld;

  beforeEach(() => {
    world = new QuizWorld();
  });
  afterEach(() => world.dispose());

  it('create and update: a draft, its replayed create and a compare-and-set edit', async () => {
    const drive = serviceDriver(world);
    const body = {
      intent_id: world.nextId(),
      title: 'Quiz 1',
      assessment_category_version: 'category/v1',
      class_id: CLASS_7A,
      subject_id: SUBJECT_X,
    };
    const created = await drive.create(USER_TEACHER, body);
    const replayed = await drive.create(USER_TEACHER, body);
    const { grants, versions } = world.ports();
    const authoring = new LmsQuizAuthoringService(
      world.prisma as PrismaService,
      grants,
      versions,
    );
    const updated = await authoring.update(USER_TEACHER, created.id, {
      expected_row_version: 1,
      title: 'Quiz 1 (edited)',
    });
    expect(replayed).toEqual(created);
    expect(created.offering_id).toBeNull();
    expect(updated).toMatchObject({ title: 'Quiz 1 (edited)', row_version: 2 });
    expect([
      ...shape('create', created),
      ...shape('create', replayed),
      ...shape('update', updated),
    ]).toEqual([]);
  });

  it('addQuestion: a typed question with exact points and accessibility, and its replay', async () => {
    const drive = serviceDriver(world);
    const quizId = await createDraft(world, drive);
    const spec = trueFalse('The sky is blue', '2.50');
    const body = {
      intent_id: world.nextId(),
      question_type: spec.question_type,
      prompt: spec.prompt,
      points: spec.points,
      payload: spec.payload,
      accessibility: { text_alternative: spec.prompt },
    };
    const added = await drive.addQuestion(USER_TEACHER, quizId, body);
    const replayed = await drive.addQuestion(USER_TEACHER, quizId, body);
    expect(typeof added.points).toBe('string');
    expect(replayed).toEqual(added);
    expect([
      ...shape('addQuestion', added),
      ...shape('addQuestion', replayed),
    ]).toEqual([]);
  });
});
