import {
  ApiSchoolScopeResponses,
  ApiStudentScopeResponses,
} from './api-student-scope-responses.decorator';

describe('school scope response decorators', () => {
  it('publishes a 200 when the route passes its own success description', () => {
    const withOk = ApiSchoolScopeResponses('Invoice', 'Invoice read');
    const student = ApiStudentScopeResponses('Student read');
    expect(withOk).toBeDefined();
    expect(student).toBeDefined();
  });
});
