import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { renderRefusal } from '../common/testing/inv-tenancy-013-refusal.spec-helper';
import {
  ATTENDANCE_CLASS_SCOPE_UNRESOLVED,
  ATTENDANCE_SCHOOL_SCOPE_DENIED,
} from './attendance-class-ownership.helper';
import {
  ATTENDANCE_COHORT_NOT_ASSIGNED,
  resolveGrantedAttendanceCohort,
} from './attendance-grant-cohort.helper';
import {
  listConfiguredSessions,
  readScopedSession,
} from './attendance-configured-session-read.helper';

jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

/**
 * INV-TENANCY-013 sweep — the configured-attendance READS keyed by a session
 * or cohort id (`GET /attendance/configured-sessions/:id`, `/:id/roster`,
 * `/:id/commit` and the `cohort_id` list).
 *
 * Before: a session in the caller's granted school whose cohort the caller may
 * not read answered 403 while a missing session answered 404, and the cohort
 * list answered three DIFFERENT 403 messages for a missing cohort, a
 * sibling-school cohort and an unassigned cohort, so the answer told an
 * existing id from a missing one. The cohort resolver is doubled to throw each
 * of its real refusals; the read must collapse all of them into one 404.
 * Writes (open, commit, correct) keep the resolver's own refusals.
 */
const TENANT = 'tenant-a';
const ORG = 'school-a';
const COHORT_REFUSALS = [
  ATTENDANCE_CLASS_SCOPE_UNRESOLVED,
  ATTENDANCE_SCHOOL_SCOPE_DENIED,
  ATTENDANCE_COHORT_NOT_ASSIGNED,
];

const SESSION = {
  id: 'session-1',
  organization_id: ORG,
  cohort_id: 'cohort-1',
  policy_version_id: 'policy-1',
  roster_version: 1,
  state: 'open',
  opened_at: new Date('2026-01-01T08:00:00.000Z'),
  purpose: 'REGISTER',
};

function prismaWith(session: typeof SESSION | null) {
  return {
    attendance_sessions: {
      findFirst: jest.fn().mockResolvedValue(session),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
}

const cohortResolver = resolveGrantedAttendanceCohort as jest.Mock;

describe('INV-TENANCY-013 configured attendance reads', () => {
  beforeEach(() => cohortResolver.mockReset());

  it('answers a missing session and a session of every unreadable cohort with byte-identical 404s', async () => {
    const missing = await renderRefusal(
      readScopedSession(
        prismaWith(null) as never,
        'actor',
        TENANT,
        { grants: [] },
        'session-1',
      ),
    );
    expect(missing.status).toBe(404);
    expect(missing.raw).toContain(ErrorCode.ATTENDANCE_SESSION_NOT_FOUND);

    for (const message of COHORT_REFUSALS) {
      cohortResolver.mockRejectedValueOnce(new ForbiddenException(message));
      const refusal = await renderRefusal(
        readScopedSession(
          prismaWith(SESSION) as never,
          'actor',
          TENANT,
          { grants: [] },
          'session-1',
        ),
      );
      expect(refusal).toEqual(missing);
    }
    cohortResolver.mockResolvedValueOnce('school-b');
    const mismatch = await renderRefusal(
      readScopedSession(
        prismaWith(SESSION) as never,
        'actor',
        TENANT,
        { grants: [] },
        'session-1',
      ),
    );
    expect(mismatch).toEqual(missing);
  });

  it('answers a missing, sibling-school and unassigned cohort list with byte-identical 404s and reads no session', async () => {
    const refusals = [];
    for (const message of COHORT_REFUSALS) {
      cohortResolver.mockRejectedValueOnce(new ForbiddenException(message));
      const prisma = prismaWith(SESSION);
      refusals.push(
        await renderRefusal(
          listConfiguredSessions(
            prisma as never,
            'actor',
            TENANT,
            { grants: [] },
            { cohort_id: 'cohort-1' },
          ),
        ),
      );
      expect(prisma.attendance_sessions.findMany).not.toHaveBeenCalled();
    }

    expect(refusals[0].status).toBe(404);
    expect(refusals[0].raw).toContain('Attendance class not found');
    expect(refusals[1]).toEqual(refusals[0]);
    expect(refusals[2]).toEqual(refusals[0]);
  });

  it('serves a readable session and cohort list (positive control) and passes non-scope errors through', async () => {
    cohortResolver.mockResolvedValue(ORG);
    await expect(
      readScopedSession(
        prismaWith(SESSION) as never,
        'actor',
        TENANT,
        { grants: [] },
        'session-1',
      ),
    ).resolves.toEqual(SESSION);
    const prisma = prismaWith(SESSION);
    await listConfiguredSessions(
      prisma as never,
      'actor',
      TENANT,
      { grants: [] },
      { cohort_id: 'cohort-1' },
    );
    expect(prisma.attendance_sessions.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      cohort_id: 'cohort-1',
    });

    const outage = new Error('database unavailable');
    cohortResolver.mockRejectedValueOnce(outage);
    await expect(
      readScopedSession(
        prismaWith(SESSION) as never,
        'actor',
        TENANT,
        { grants: [] },
        'session-1',
      ),
    ).rejects.toBe(outage);
  });
});
