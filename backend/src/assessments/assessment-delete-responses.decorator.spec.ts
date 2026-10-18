import { AssessmentsController } from './assessments.controller';
import { AssessmentsReadController } from './assessments-read.controller';
import { GradesAssessmentsController } from '../grades/assessments/assessments.controller';

describe('assessment delete route OpenAPI responses', () => {
  it.each([
    ['assessments', AssessmentsController.prototype.remove],
    ['grades/assessments', GradesAssessmentsController.prototype.remove],
  ])('%s delete documents 200, 400, 409 and 503', (_name, handler) => {
    const responses = Reflect.getMetadata('swagger/apiResponse', handler);
    expect(Object.keys(responses)).toEqual(
      expect.arrayContaining(['200', '400', '409', '503']),
    );
  });
});

describe('assessment migration-gate 503 on read and write routes', () => {
  it.each([
    ['assessments read', AssessmentsReadController],
    ['grades/assessments', GradesAssessmentsController],
  ])('%s documents 503 at controller level', (_name, controller) => {
    const responses = Reflect.getMetadata('swagger/apiResponse', controller);
    expect(Object.keys(responses)).toContain('503');
  });
});
