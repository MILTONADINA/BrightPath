import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  countAudience,
  isCurrentParticipant,
  joinDenied,
  persistJoinGrant,
  requestHandoff,
} from './lms-video-join.helper';

describe('lms video join helper', () => {
  const scope = {
    tenantId: 'tenant-1',
    organizationId: 'org-1',
    classId: 'class-1',
    subjectId: 'subj-1',
  };

  it('counts the audience and accepts a current learner', async () => {
    const prisma = {
      students: {
        count: jest.fn().mockResolvedValue(3),
        findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }),
      },
    };
    await expect(countAudience(prisma as never, scope as never)).resolves.toBe(
      3,
    );
    expect(prisma.students.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-1' }),
      }),
    );
    await expect(
      isCurrentParticipant(prisma as never, scope as never, 'actor-1'),
    ).resolves.toBe(true);
    expect(joinDenied('lesson_ended').code).toBe(
      ErrorCode.LMS_VIDEO_JOIN_DENIED,
    );
  });

  it('turns a duplicate join intent into a denial and rethrows other errors', async () => {
    const tx = { lms_join_grants: { create: jest.fn() } };
    const prisma = {
      $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    };
    const audit = { logAwait: jest.fn() };
    const input = {
      tenantId: 'tenant-1',
      organizationId: 'org-1',
      sessionId: 'sess-1',
      lessonId: 'lesson-1',
      actorId: 'actor-1',
      intentId: 'idem-test-1',
      handoffToken: 'handoff-test',
      issuedAt: new Date('2026-01-01T00:00:00.000Z'),
      expiresAt: new Date('2026-01-01T00:10:00.000Z'),
    };
    tx.lms_join_grants.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 't',
      }),
    );
    await expect(
      persistJoinGrant(prisma as never, audit as never, input),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_JOIN_DENIED,
    });
    tx.lms_join_grants.create.mockRejectedValue(new Error('db'));
    await expect(
      persistJoinGrant(prisma as never, audit as never, input),
    ).rejects.toThrow('db');
  });

  it('refuses a handoff the adapter does not issue', async () => {
    const adapter = {
      issueParticipantHandoff: jest.fn().mockRejectedValue(new Error('down')),
    };
    await expect(
      requestHandoff(
        adapter as never,
        {
          id: 'sess-1',
          provider_account_ref: 'acct',
          provider_session_ref: 'ps',
        },
        'actor-1',
        new Date(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.NOTIFICATION_DELIVERY_FAILED });
    adapter.issueParticipantHandoff.mockResolvedValue({
      kind: 'issued',
      handoffToken: 'handoff-test',
    });
    await expect(
      requestHandoff(
        adapter as never,
        {
          id: 'sess-1',
          provider_account_ref: 'acct',
          provider_session_ref: 'ps',
        },
        'actor-1',
        new Date(),
      ),
    ).resolves.toBe('handoff-test');
  });
});
