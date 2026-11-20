import 'reflect-metadata';
import { validationFields } from './validation-fields.spec-helper';
import { AttendanceSessionsController } from './attendance-sessions.controller';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';
import { OpenConfiguredSessionDto } from './dto/attendance-configured-session.dto';
import { CreateAttendanceSessionDto } from './dto/attendance-session.dto';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { ErrorCode } from '../common/errors/error-codes';
import {
  COURSE_SESSION_CRITERIA,
  isCourseSessionCriterionApproved,
} from './attendance-course-session.helper';
import {
  COHORT,
  INTENT,
  MARKS,
  POLICY,
} from './attendance-commit-fixture.spec-helper';

const SECTION = '12121212-1212-4212-8212-121212121212';
const COURSE = '34343434-3434-4434-8434-343434343434';

describe('BP-ATTENDANCE-COMMIT-001 FR-009 reusing capture and commit identifiers for a course session is not approval', () => {
  const service = { createSession: jest.fn() };
  const controller = new AttendanceSessionsController(service as never);
  const req = { user: { sub: 'teacher-1' }, userRoles: ['teacher'] } as never;
  beforeEach(() => jest.clearAllMocks());

  it.each([
    [
      'a course id',
      { class_section_id: SECTION, course_id: COURSE, date: '2026-11-10' },
    ],
    [
      'a lecture session type',
      {
        class_section_id: SECTION,
        session_type: 'lecture',
        date: '2026-11-10',
      },
    ],
    [
      'a module session type',
      {
        class_section_id: SECTION,
        session_type: 'Module tutorial',
        date: '2026-11-10',
      },
    ],
  ])(
    'BP-ATTENDANCE-COMMIT-001 FR-009: creating a session that names %s refuses as unavailable and reaches no service',
    (_label, body) => {
      let refused: unknown;
      try {
        controller.createSession(
          req,
          body as unknown as CreateAttendanceSessionDto,
        );
      } catch (error) {
        refused = error;
      }
      expect(refused).toMatchObject({
        code: ErrorCode.ATTENDANCE_COURSE_SESSION_UNAVAILABLE,
        details: {
          operation: 'capture',
          unapproved_criteria: [...COURSE_SESSION_CRITERIA],
        },
      });
      expect(service.createSession).not.toHaveBeenCalled();
    },
  );

  it('BP-ATTENDANCE-COMMIT-001 FR-009: a school-session request is not blocked by the course refusal and takes its own path', () => {
    controller.createSession(req, {
      class_section_id: SECTION,
      date: '2026-11-10',
    } as CreateAttendanceSessionDto);
    expect(service.createSession).toHaveBeenCalledWith(
      'teacher-1',
      SECTION,
      '2026-11-10',
      ['teacher'],
    );
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-009: the configured open and commit bodies refuse any course discriminator before the service, so reused ids select no course variant', async () => {
    const pipe = new BrightPathValidationPipe();
    const commit = {
      type: 'body' as const,
      metatype: CommitConfiguredSessionDto,
    };
    const open = { type: 'body' as const, metatype: OpenConfiguredSessionDto };
    const commitBody = {
      intent_id: INTENT,
      base_roster_version: 3,
      policy_version_id: POLICY,
      marks: MARKS,
    };
    const openBody = {
      intent_id: INTENT,
      cohort_id: COHORT,
      session_date: '2026-11-10',
      configured_session_id: 'morning',
    };
    for (const extra of [
      { course_id: COURSE },
      { course_session_id: COURSE },
      { session_type: 'lecture' },
    ]) {
      const [field] = Object.keys(extra);
      const expected = [`${field}:whitelistValidation`];
      expect(
        await validationFields(
          pipe.transform({ ...commitBody, ...extra }, commit),
        ),
      ).toEqual(expected);
      expect(
        await validationFields(pipe.transform({ ...openBody, ...extra }, open)),
      ).toEqual(expected);
    }
    await expect(pipe.transform(commitBody, commit)).resolves.toBeInstanceOf(
      CommitConfiguredSessionDto,
    );
    await expect(pipe.transform(openBody, open)).resolves.toBeInstanceOf(
      OpenConfiguredSessionDto,
    );
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-009: every reused operation keeps its own unapproved criteria, so approving none of the school operations approves a course one', () => {
    for (const operation of ['capture', 'commit'] as const) {
      expect(
        COURSE_SESSION_CRITERIA.map((criterion) =>
          isCourseSessionCriterionApproved(operation, criterion),
        ),
      ).toEqual([false, false, false]);
    }
  });
});
