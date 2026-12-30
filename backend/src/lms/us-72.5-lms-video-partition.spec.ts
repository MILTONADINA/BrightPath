/**
 * Feature 72 (BPB-LMS-VIDEO-PROVIDER) row spec US-72.5: separate provider
 * identities and secrets from course data.
 *
 * Independent test (spec): serialize a course and a timetable record holding
 * a join secret and a raw recording URL; contract validation rejects both in
 * favour of opaque identities, and exact short-lived capabilities are issued
 * instead of a stored secret.
 *
 * Written per the 2026-11-10 owner order; NOT run by the coder.
 */
import { lastValueFrom, of } from 'rxjs';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  JOIN_GRANT_MAX_TTL_SECONDS,
  hashCapability,
} from '../common/graph-lms-video-provider-policy-helper';
import { SandboxVideoProviderAdapter } from '../integrations/video-adapters/sandbox-video-provider.adapter';
import {
  LmsVideoContractInterceptor,
  LmsVideoContractPipe,
} from './lms-video-contract.guard';
import {
  joinExpiry,
  participantKey,
  persistJoinGrant,
  requestHandoff,
} from './video/lms-video-join.helper';

const JOIN_SECRET = 'join-pass-31337';
const RAW_RECORDING = 'https://cdn.example.test/raw/lesson-recording.mp4';

const courseRecord = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  title: 'Algebra live lesson',
  material_type: 'video',
  join_password: JOIN_SECRET,
  recording_url: RAW_RECORDING,
};

const timetableRecord = {
  id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  day_of_week: 2,
  period_number: 3,
  room: 'Online',
  meeting_password: JOIN_SECRET,
  storage_url: RAW_RECORDING,
};

function serialize(subject: string, body: unknown): Promise<unknown> {
  const next: CallHandler = { handle: () => of(body) };
  return lastValueFrom(
    new LmsVideoContractInterceptor(subject).intercept(
      {} as ExecutionContext,
      next,
    ),
  );
}

function expectRejected(error: unknown, subject: string, paths: string[]) {
  expect(error).toBeInstanceOf(DomainException);
  const domain = error as DomainException;
  expect(domain.code).toBe(ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED);
  const details = domain.details as {
    subject: string;
    violations: { path: string; reason: string }[];
  };
  expect(details.subject).toBe(subject);
  expect(details.violations.map((v) => v.path).sort()).toEqual(
    [...paths].sort(),
  );
  // The rejection never echoes the secret or the raw URL.
  const echoed = JSON.stringify({
    message: domain.message,
    details: domain.details,
  });
  expect(echoed).not.toContain(JOIN_SECRET);
  expect(echoed).not.toContain(RAW_RECORDING);
}

describe('US-72.5 Separate provider identities and secrets from course data', () => {
  it('US-72.5: serializing a course record with a join secret and a raw recording URL is rejected', async () => {
    const error = await serialize('course_material', courseRecord).catch(
      (e: unknown) => e,
    );
    expectRejected(error, 'course_material', [
      '$.join_password',
      '$.recording_url',
    ]);
  });

  it('US-72.5: serializing a timetable record with a join secret and a raw storage URL is rejected', async () => {
    const error = await serialize('timetable_entry', {
      data: [timetableRecord],
    }).catch((e: unknown) => e);
    expectRejected(error, 'timetable_entry', [
      '$.data[0].meeting_password',
      '$.data[0].storage_url',
    ]);
  });

  it('US-72.5: the same records are rejected on the way in, before any write', () => {
    for (const [subject, record, paths] of [
      ['course_material', courseRecord, ['$.join_password', '$.recording_url']],
      [
        'timetable_entry',
        timetableRecord,
        ['$.meeting_password', '$.storage_url'],
      ],
    ] as const) {
      let thrown: unknown;
      try {
        new LmsVideoContractPipe(subject).transform(record);
      } catch (error) {
        thrown = error;
      }
      expectRejected(thrown, subject, [...paths]);
    }
  });

  it('US-72.5: records holding opaque provider identities instead pass unchanged', async () => {
    const opaqueCourse = {
      id: courseRecord.id,
      title: courseRecord.title,
      video_lesson_ref: 'lesson_5f2c9a0e1b7d',
      recording_ref: 'rec_ref_00000001',
    };
    const opaqueTimetable = {
      id: timetableRecord.id,
      room: 'Online',
      lesson_ref: 'lesson_5f2c9a0e1b7d',
    };
    await expect(serialize('course_material', opaqueCourse)).resolves.toBe(
      opaqueCourse,
    );
    await expect(serialize('timetable_entry', opaqueTimetable)).resolves.toBe(
      opaqueTimetable,
    );
    expect(
      new LmsVideoContractPipe('timetable_entry').transform(opaqueTimetable),
    ).toBe(opaqueTimetable);
  });

  it('US-72.5: an authorized participant obtains an exact short-lived capability through NestJS, never a stored secret', async () => {
    const adapter = new SandboxVideoProviderAdapter();
    const room = await adapter.createRoom({
      accountRef: 'acct_sbx_0001',
      correlationKey: 'lesson:l1:v1',
      startsAt: new Date('2026-11-20T06:00:00Z'),
      endsAt: new Date('2026-11-20T06:40:00Z'),
    });
    const session = {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      provider_account_ref: 'acct_sbx_0001',
      provider_session_ref: (room as { providerSessionRef: string })
        .providerSessionRef,
    };
    const learner = '77777777-7777-4777-8777-777777777777';
    const now = new Date('2026-11-20T06:01:00Z');
    const expiresAt = joinExpiry(now);
    expect(expiresAt.getTime() - now.getTime()).toBe(
      JOIN_GRANT_MAX_TTL_SECONDS * 1000,
    );
    const issue = jest.spyOn(adapter, 'issueParticipantHandoff');
    const token = await requestHandoff(adapter, session, learner, expiresAt);
    // Exact: bound to this session and an opaque key for this participant.
    expect(issue.mock.calls[0][0]).toMatchObject({
      providerSessionRef: session.provider_session_ref,
      participantKey: participantKey(session.id, learner),
      expiresAt,
    });
    expect(token).not.toMatch(/^https?:\/\//);

    // Only the hash of the capability is stored with its expiry.
    const stored: Record<string, unknown>[] = [];
    const prisma: Record<string, unknown> = {
      lms_join_grants: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          stored.push(data);
          return { id: 'grant-1' };
        }),
      },
    };
    prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    await persistJoinGrant(
      prisma as never,
      { logAwait: jest.fn().mockResolvedValue(undefined) } as never,
      {
        tenantId: '11111111-1111-4111-8111-111111111111',
        organizationId: '22222222-2222-4222-8222-222222222222',
        sessionId: session.id,
        lessonId: '33333333-3333-4333-8333-333333333333',
        actorId: learner,
        intentId: '66666666-6666-4666-8666-666666666666',
        handoffToken: token,
        issuedAt: now,
        expiresAt,
      },
    );
    expect(stored[0]).toMatchObject({
      capability_hash: hashCapability(token),
      expires_at: expiresAt,
    });
    expect(JSON.stringify(stored)).not.toContain(token);
  });
});
