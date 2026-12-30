import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertBearerSessionLiveBeforeScope } from './bearer-pre-scope-revocation.helper';
import { buildRequestAuthorizationSnapshot } from '../request-authorization-snapshot.helper';
import { performance } from 'node:perf_hooks';
import { stubDelegateMethod } from '../../common/testing/stub-delegate-method.spec-helper';

const USER = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';
const payload = { sub: USER, session_id: SESSION, iat: 1_700_000_000 };

describe('SEC-059 production bearer provider-session backstop', () => {
  const original = process.env.NODE_ENV;
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    jest.useFakeTimers();
  });
  afterEach(() => {
    process.env.NODE_ENV = original;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function setup() {
    const prisma = new PrismaService();
    const local = stubDelegateMethod(
      prisma.user_sessions,
      'findMany',
    ).mockResolvedValue([]);
    const provider = jest.spyOn(prisma, '$queryRaw').mockResolvedValue([]);
    const profile = jest
      .spyOn(prisma.profiles, 'findUnique')
      .mockRejectedValue(new Error('Business scope must not be read'));
    return { prisma, local, provider, profile };
  }

  it('refuses a provider-only logout by default before resolving business scope', async () => {
    const h = setup();
    await expect(
      assertBearerSessionLiveBeforeScope(h.prisma, payload),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(h.provider).toHaveBeenCalledTimes(1);
    expect(h.profile).not.toHaveBeenCalled();
    expect(h.provider.mock.calls[0][0]).toMatchObject({
      values: [USER, SESSION],
    });
  });

  it('refuses provider logout before global guards can build profile or tenant scope', async () => {
    const h = setup();
    await expect(
      buildRequestAuthorizationSnapshot(h.prisma, {
        subjectId: USER,
        sessionId: SESSION,
        iat: payload.iat,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(h.profile).not.toHaveBeenCalled();
    expect(h.provider).toHaveBeenCalledTimes(1);
  });

  it('allows a live native bearer, then refuses provider logout on the very next request', async () => {
    const h = setup();
    h.provider.mockResolvedValueOnce([{ not_after: null }]);
    await expect(
      assertBearerSessionLiveBeforeScope(h.prisma, payload),
    ).resolves.toBeUndefined();
    await expect(
      assertBearerSessionLiveBeforeScope(h.prisma, payload),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(h.provider).toHaveBeenCalledTimes(2);
  });

  it('does not cache local revocation or let provider liveness override it', async () => {
    const h = setup();
    h.provider.mockResolvedValue([{ not_after: null }]);
    await assertBearerSessionLiveBeforeScope(h.prisma, payload);
    h.local.mockResolvedValueOnce([
      { session_token: SESSION, is_active: false, ended_at: new Date() },
    ]);
    await expect(
      assertBearerSessionLiveBeforeScope(h.prisma, payload),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(h.provider).toHaveBeenCalledTimes(1);
    expect(h.local).toHaveBeenCalledTimes(2);
  });

  it('fails closed on provider storage outage and never reuses expired positive state', async () => {
    const h = setup();
    h.provider.mockResolvedValueOnce([{ not_after: null }]);
    await assertBearerSessionLiveBeforeScope(h.prisma, payload);
    h.provider.mockRejectedValueOnce(new Error('private database detail'));
    await expect(
      assertBearerSessionLiveBeforeScope(h.prisma, payload),
    ).rejects.toThrow('Unable to verify account. Please try again later.');
  });

  it('refuses absent session IDs and expired provider sessions', async () => {
    const h = setup();
    await expect(
      assertBearerSessionLiveBeforeScope(h.prisma, { sub: USER }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(h.provider).not.toHaveBeenCalled();
    h.provider.mockResolvedValueOnce([{ not_after: new Date(Date.now() - 1) }]);
    await expect(
      assertBearerSessionLiveBeforeScope(h.prisma, payload),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('caps the added wait at one second when provider storage never answers', async () => {
    const h = setup();
    h.provider.mockImplementationOnce(() => new Promise(() => {}));
    const result = assertBearerSessionLiveBeforeScope(h.prisma, payload).catch(
      (error: unknown) => error,
    );
    await jest.advanceTimersByTimeAsync(1000);
    expect(await result).toBeInstanceOf(UnauthorizedException);
  });

  it('measures added liveness overhead with explicitly synthetic one-millisecond storage latency', async () => {
    jest.useRealTimers();
    const h = setup();
    h.provider.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1));
      return [{ not_after: null }];
    });
    const samples: number[] = [];
    for (let i = 0; i < 30; i += 1) {
      const start = performance.now();
      await assertBearerSessionLiveBeforeScope(h.prisma, payload);
      samples.push(performance.now() - start);
    }
    samples.sort((a, b) => a - b);
    expect(h.provider).toHaveBeenCalledTimes(30);
    process.stdout.write(
      `SEC-059 synthetic storage harness: n=30 p50_ms=${samples[15].toFixed(3)} p95_ms=${samples[28].toFixed(3)}; NOT a stack benchmark\n`,
    );
  });
});
