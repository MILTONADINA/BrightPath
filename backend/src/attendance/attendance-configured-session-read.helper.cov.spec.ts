import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { LIST_CURSOR_PATTERN } from '../common/bound-list-cursor.helper';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import {
  attendanceSchoolScope,
  listSessionRoster,
  readScopedSession,
} from './attendance-configured-session-read.helper';

jest.mock('./attendance-organization-scope.helper', () => ({
  resolveAttendanceScope: jest.fn(),
}));
jest.mock('./attendance-grant-cohort.helper', () => ({
  resolveGrantedAttendanceCohort: jest.fn(),
}));
jest.mock('./attendance-roster-overlay.helper', () => ({
  overlayCorrectedStatuses: jest.fn(async (_p, _t, _o, _s, data) => data),
}));

import { resetPurposeKeysForTest } from '../common/purpose-keys.helper';

const TENANT = 'tenant-1';
const ORG = 'org-1';
const ACTOR = 'user-1';

// Cursors are MAC-protected under the LIST_CURSOR purpose key (test-only root, built at run time).
const savedRoot = process.env.ENCRYPTION_KEY;
beforeEach(() => {
  process.env.ENCRYPTION_KEY = 'synthetic-cursor-key-'.padEnd(32, 'x');
  resetPurposeKeysForTest();
});
afterAll(() => {
  if (savedRoot === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = savedRoot;
  resetPurposeKeysForTest();
});

describe('configured session read edges', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses a tenant-wide scope resolved for another tenant', async () => {
    (resolveAttendanceScope as jest.Mock).mockResolvedValue({
      tenantId: 'other',
      organizationId: ORG,
    });
    await expect(
      attendanceSchoolScope({} as never, ACTOR, TENANT, {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a profile that belongs to another tenant', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: 'other',
          organization_id: ORG,
          school_id: null,
        }),
      },
    };
    await expect(
      attendanceSchoolScope(prisma as never, ACTOR, TENANT, {
        tenantWide: false,
        organizationIds: [ORG],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuses a session whose cohort school is outside the granted school', async () => {
    const prisma = {
      attendance_sessions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'session-1',
          organization_id: ORG,
          cohort_id: 'cohort-1',
          policy_version_id: 'p',
          roster_version: 1,
          state: 'open',
          opened_at: new Date(),
          purpose: 'REGISTER',
        }),
      },
    };
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(
      'other-org',
    );
    await expect(
      readScopedSession(
        prisma as never,
        ACTOR,
        TENANT,
        { grants: [] },
        'session-1',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ATTENDANCE_SESSION_NOT_FOUND });
  });

  it('uses the last returned learner as the next cursor when another page exists', async () => {
    const prisma = {
      attendance_sessions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'session-1',
          organization_id: ORG,
          cohort_id: 'cohort-1',
        }),
      },
      attendance_session_marks: {
        findMany: jest.fn().mockResolvedValue([
          { learner_id: 'a', status: 'PRESENT' },
          { learner_id: 'b', status: 'ABSENT' },
        ]),
      },
    };
    (resolveGrantedAttendanceCohort as jest.Mock).mockResolvedValue(ORG);
    const page = await listSessionRoster(
      prisma as never,
      ACTOR,
      TENANT,
      { grants: [] },
      'session-1',
      { limit: 1 },
    );
    expect(page.meta).toEqual({
      limit: 1,
      hasMore: true,
      nextCursor: expect.stringMatching(LIST_CURSOR_PATTERN),
    });
    expect(page.data).toEqual([{ learner_id: 'a', status: 'PRESENT' }]);
  });
});
