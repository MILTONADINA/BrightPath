/**
 * FR-027 (BP-MESSAGE-DIRECT-001; BP-MESSAGE-DIRECT-AC-001): a direct in-app
 * message stays within a server-derived two-party audience; a blocked or revoked
 * participant must receive nothing. Blocking rules are undefined, so after the
 * deny-by-default admission check the path refuses with
 * MESSAGE_BLOCKING_RULES_UNDEFINED and reads/writes nothing.
 */
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('../../common/capabilities/record-boundaries.capabilities', () => {
  const actual = jest.requireActual(
    '../../common/capabilities/record-boundaries.capabilities',
  );
  return {
    ...actual,
    RECORD_BOUNDARY_PROFILE_DENIED: new Set(),
    isRecordBoundaryGranted: jest.fn(() => true),
  };
});
import { isRecordBoundaryGranted } from '../../common/capabilities/record-boundaries.capabilities';
import { RecordBoundariesMessageDirectService } from './record-boundaries-message-direct.service';

const dto = {
  intent_id: '00000000-0000-4000-8000-0000000000e1',
  organization_id: '00000000-0000-4000-8000-0000000000b1',
  recipient_user_id: '00000000-0000-4000-8000-0000000000d1',
  body: 'Hello',
};

function service() {
  const prisma = {
    user_roles: { findMany: jest.fn() },
    message_audience_snapshots: { findFirst: jest.fn() },
  };
  return {
    prisma,
    svc: new RecordBoundariesMessageDirectService(
      prisma as never,
      { resume: jest.fn() } as never,
    ),
  };
}

function caught(fn: () => unknown): unknown {
  try {
    void fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('FR-027 direct message', () => {
  it('refuses an ungranted caller with MESSAGE_AUDIENCE_NOT_APPROVED', () => {
    (isRecordBoundaryGranted as jest.Mock).mockReturnValueOnce(false);
    const { svc, prisma } = service();
    expect(caught(() => svc.send('a', 't', [], dto))).toMatchObject({
      code: ErrorCode.MESSAGE_AUDIENCE_NOT_APPROVED,
    });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('refuses with MESSAGE_BLOCKING_RULES_UNDEFINED before any read or write', () => {
    const { svc, prisma } = service();
    expect(caught(() => svc.send('a', 't', ['teacher'], dto))).toMatchObject({
      code: ErrorCode.MESSAGE_BLOCKING_RULES_UNDEFINED,
    });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    expect(prisma.message_audience_snapshots.findFirst).not.toHaveBeenCalled();
  });
});
