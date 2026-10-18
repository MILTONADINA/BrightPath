import { describe, expect, it } from 'vitest';
import {
  STUDENT_DATA_LOCATOR_CLAUSES,
  evaluateUnauthenticatedStudentRoute,
  type StudentRouteObservation,
} from '../../e2e/tenant-isolation-verdict';

const STUDENT_ID = '00000000-aaaa-bbbb-cccc-000000000099';

const observation = (
  overrides: Partial<StudentRouteObservation> = {},
): StudentRouteObservation => ({
  finalPath: '/login',
  studentId: STUDENT_ID,
  probeMatchCount: STUDENT_DATA_LOCATOR_CLAUSES,
  studentDataCount: 0,
  renderedTextLength: 20,
  ...overrides,
});

describe('unauthenticated student-route verdict', () => {
  it('accepts an explicit redirect away from all student routes', () => {
    expect(evaluateUnauthenticatedStudentRoute(observation()).pass).toBe(true);
  });

  it('accepts a settled student URL only when the live locator sees no data', () => {
    const result = evaluateUnauthenticatedStudentRoute(
      observation({ finalPath: `/students/${STUDENT_ID}` }),
    );
    expect(result.pass).toBe(true);
  });

  it('rejects leaked student data even when every locator probe matched', () => {
    const result = evaluateUnauthenticatedStudentRoute(
      observation({
        finalPath: `/students/${STUDENT_ID}`,
        studentDataCount: 1,
      }),
    );
    expect(result).toMatchObject({ pass: false });
    expect(result.reason).toContain('rendered 1 data elements');
  });

  it('rejects a dead absence locator instead of trusting its zero count', () => {
    const result = evaluateUnauthenticatedStudentRoute(
      observation({ probeMatchCount: STUDENT_DATA_LOCATOR_CLAUSES - 1 }),
    );
    expect(result).toMatchObject({ pass: false });
    expect(result.reason).toContain('Locator is not live');
  });

  it('rejects a blank/crashed shell instead of treating it as a redirect', () => {
    const result = evaluateUnauthenticatedStudentRoute(
      observation({ renderedTextLength: 0 }),
    );
    expect(result).toMatchObject({ pass: false });
    expect(result.reason).toContain('blank shell');
  });

  it('rejects a redirect to a different student record', () => {
    const result = evaluateUnauthenticatedStudentRoute(
      observation({ finalPath: '/students/another-student' }),
    );
    expect(result).toMatchObject({ pass: false });
    expect(result.reason).toContain('another student route');
  });
});
