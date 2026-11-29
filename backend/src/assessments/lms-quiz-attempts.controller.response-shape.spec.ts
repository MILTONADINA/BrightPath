import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { LmsQuizAttemptsController } from './lms-quiz-attempts.controller';
import {
  QuizWorld,
  USER_LEARNER,
  publishedQuiz,
  serviceDriver,
  trueFalse,
} from './lms-quiz-acceptance.spec-helper';

/** INV-CONTRACT-023: attempt allocation publishes what LmsQuizAttemptsService returns. */
describe('INV-CONTRACT-023 quiz attempt allocation matches its published DTO', () => {
  let world: QuizWorld;

  beforeEach(() => {
    world = new QuizWorld();
  });
  afterEach(() => world.dispose());

  it('allocate: a first attempt, its replay and a second attempt', async () => {
    const drive = serviceDriver(world);
    const { quizId } = await publishedQuiz(world, drive, [
      trueFalse('Q1', '6'),
      trueFalse('Q2', '4'),
    ]);
    const intent = world.nextId();
    const first = await drive.allocate(USER_LEARNER, quizId, {
      intent_id: intent,
    });
    const replay = await drive.allocate(USER_LEARNER, quizId, {
      intent_id: intent,
    });
    const second = await drive.allocate(USER_LEARNER, quizId, {
      intent_id: world.nextId(),
    });
    expect(replay).toEqual(first);
    expect(second.attempt_no).toBe(2);
    const mismatches = [first, replay, second].flatMap((body) =>
      routeResponseMismatches(LmsQuizAttemptsController, 'allocate', body),
    );
    expect(mismatches).toEqual([]);
  });
});
