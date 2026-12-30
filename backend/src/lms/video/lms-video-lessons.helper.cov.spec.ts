import { ExecutionContext } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { VIDEO_OPERATIONS } from '../../common/graph-lms-video-provider-policy-helper';
import {
  LmsVideoIdempotencyKeyGuard,
  createLessonWithSession,
  driveProviderEffect,
  loadVideoProfileFacts,
  scheduleRefusal,
  lessonIntervalFromLocal,
  meetingStateOf,
  readIdempotencyKey,
} from './lms-video-lessons.helper';

function ctx(
  headers: Record<string, string | string[] | undefined> | undefined,
): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => ({ headers }) }) } as never;
}

describe('video lesson idempotency', () => {
  it('reads a trimmed key from either header', () => {
    expect(readIdempotencyKey({})).toBeNull();
    expect(
      readIdempotencyKey({ headers: { 'idempotency-key': '  idem-test-1  ' } }),
    ).toBe('idem-test-1');
    expect(
      readIdempotencyKey({ headers: { 'x-idempotency-key': ['idem-test-2'] } }),
    ).toBe('idem-test-2');
    expect(
      readIdempotencyKey({ headers: { 'idempotency-key': '   ' } }),
    ).toBeNull();
  });

  it('rejects a missing or oversized key and accepts a short one', () => {
    const guard = new LmsVideoIdempotencyKeyGuard();
    expect(guard.canActivate(ctx({ 'idempotency-key': 'idem-test-1' }))).toBe(
      true,
    );
    expect(() => guard.canActivate(ctx(undefined))).toThrow();
    expect(() =>
      guard.canActivate(ctx({ 'idempotency-key': 'k'.repeat(201) })),
    ).toThrow();
  });

  it('maps provider session state and a local interval', () => {
    expect(meetingStateOf('reconciled')).toBe('ready');
    expect(meetingStateOf('failed')).toBe('unavailable');
    expect(meetingStateOf(null)).toBe('creating');
    const interval = lessonIntervalFromLocal('UTC', {
      local_date: '2026-03-02',
      local_start_time: '09:00',
      local_end_time: '10:00',
    });
    expect(interval.endsAt.getTime()).toBeGreaterThan(
      interval.startsAt.getTime(),
    );
  });
});

describe('video lesson helper remaining branches', () => {
  const OP = VIDEO_OPERATIONS[0];

  it('has no profile facts when no evidence row exists', async () => {
    const prisma = {
      lms_video_provider_profiles: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    await expect(
      loadVideoProfileFacts(prisma as never, 'tenant-1', 'org-1', OP),
    ).resolves.toBeNull();
    expect(prisma.lms_video_provider_profiles.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', organization_id: 'org-1', operation: OP },
    });
  });

  it('names an invalid interval as a field validation error', () => {
    expect(scheduleRefusal('interval_invalid').getResponse()).toMatchObject({
      code: ErrorCode.VALIDATION_FIELD_INVALID,
    });
  });

  it('rethrows a failure that is not a duplicate intent and maps a duplicate to null', async () => {
    const input = {
      tenantId: 't',
      organizationId: 'o',
      classId: 'c',
      subjectId: 's',
    } as never;
    const audit = {} as never;
    await expect(
      createLessonWithSession(
        {
          $transaction: jest.fn().mockRejectedValue(new Error('db down')),
        } as never,
        audit,
        input,
      ),
    ).rejects.toThrow('db down');
    const duplicate = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
    await expect(
      createLessonWithSession(
        { $transaction: jest.fn().mockRejectedValue(duplicate) } as never,
        audit,
        input,
      ),
    ).resolves.toBeNull();
  });

  it('treats a throwing provider call as an unknown outcome, never success', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      lms_provider_sessions: { updateMany, findFirst: jest.fn() },
    };
    const adapter = {
      createRoom: jest.fn().mockRejectedValue(new Error('network')),
    };
    const state = await driveProviderEffect(
      prisma as never,
      adapter as never,
      {
        id: 'session-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        idempotency_key: 'idem-test-1',
        provider_account_ref: 'account-1',
        reconciliation_state: 'pending',
        provider_session_ref: null,
      },
      {
        startsAt: new Date('2026-03-02T09:00:00Z'),
        endsAt: new Date('2026-03-02T10:00:00Z'),
      } as never,
    );
    expect(state).toBe('indeterminate');
    expect(updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          reconciliation_state: 'indeterminate',
        }),
        data: expect.not.objectContaining({
          provider_session_ref: expect.anything(),
        }),
      }),
    );
  });
});
