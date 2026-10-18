import { AssessmentsController } from './assessments.controller';
import { GradesAssessmentsController } from '../grades/assessments/assessments.controller';

describe('assessment delete route OpenAPI responses', () => {
  it.each([
    ['assessments', AssessmentsController.prototype.remove],
    ['grades/assessments', GradesAssessmentsController.prototype.remove],
  ])('%s delete documents 400, 409 and 503', (_name, handler) => {
    const responses = Reflect.getMetadata('swagger/apiResponse', handler);
    expect(Object.keys(responses)).toEqual(
      expect.arrayContaining(['400', '409', '503']),
    );
  });
});
