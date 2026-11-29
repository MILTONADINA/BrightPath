import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { LmsQuizKeysController } from './lms-quiz-keys.controller';
import {
  QuizWorld,
  USER_EXAMINER,
  USER_TEACHER,
  addKeyedQuestion,
  createDraft,
  serviceDriver,
  trueFalse,
} from './lms-quiz-acceptance.spec-helper';

/** INV-CONTRACT-023: protected key routes publish what LmsQuizKeysService returns. */
const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(LmsQuizKeysController, handler, body).map(
    (problem) => `${handler}: ${problem}`,
  );

describe('INV-CONTRACT-023 quiz key responses match their published DTOs', () => {
  let world: QuizWorld;

  beforeEach(() => {
    world = new QuizWorld();
  });
  afterEach(() => world.dispose());

  it('write and read: an acknowledgement, its replay, and reads with and without a rubric', async () => {
    const drive = serviceDriver(world);
    const quizId = await createDraft(world, drive);
    const question = await drive.addQuestion(USER_TEACHER, quizId, {
      intent_id: world.nextId(),
      question_type: 'TRUE_FALSE',
      prompt: 'True?',
      points: '1',
      payload: {},
      accessibility: { text_alternative: 'True?' },
    });
    const body = { intent_id: world.nextId(), key_payload: { correct: true } };
    const written = await drive.writeKey(
      USER_EXAMINER,
      quizId,
      question.id,
      body,
    );
    const replayed = await drive.writeKey(
      USER_EXAMINER,
      quizId,
      question.id,
      body,
    );
    const plain = await drive.readKey(
      USER_EXAMINER,
      quizId,
      question.id,
      'moderation review',
    );
    const rubricQuestion = await addKeyedQuestion(
      world,
      drive,
      quizId,
      trueFalse('Explain', '2', { rubric_ref: 'rubric/essay-v1' }),
    );
    const withRubric = await drive.readKey(
      USER_EXAMINER,
      quizId,
      rubricQuestion,
      'grading',
    );
    expect(written).toEqual({
      question_id: question.id,
      version_no: 1,
      written: true,
    });
    expect(replayed).toEqual(written);
    expect(plain.rubric_ref).toBeNull();
    expect(withRubric.rubric_ref).toBe('rubric/essay-v1');
    expect([
      ...shape('write', written),
      ...shape('write', replayed),
      ...shape('read', plain),
      ...shape('read', withRubric),
    ]).toEqual([]);
  });
});
