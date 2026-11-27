// FR-001 (BP-ASSESSMENT-POLICY-001, spec "API Requirements"): publish and supersede share one
// per-actor rate-limit bucket and preview has a separate per-actor bucket. Both sit on the
// shared tiers (short, medium, long) and declare no limit or window of their own.
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerException, ThrottlerGuard } from '@nestjs/throttler';
import { AcademicAssessmentPolicyController } from './academic-assessment-policy.controller';
import { AcademicAssessmentReadController } from './academic-assessment-read.controller';
import {
  ACADEMIC_ASSESSMENT_THROTTLE_TIERS,
  ASSESSMENT_POLICY_WRITE_BUCKET,
  ASSESSMENT_PREVIEW_BUCKET,
  assessmentBucketKey,
} from './academic-assessment-throttle.decorator';

type Handler = (...args: unknown[]) => unknown;

const publish = AcademicAssessmentPolicyController.prototype
  .publish as unknown as Handler;
const supersede = AcademicAssessmentPolicyController.prototype
  .supersede as unknown as Handler;
const listPolicies = AcademicAssessmentPolicyController.prototype
  .listPolicies as unknown as Handler;
const preview = AcademicAssessmentReadController.prototype
  .preview as unknown as Handler;

/** In-memory stand-in for the shared counter store: one fixed window per key. */
class CountingStorage {
  readonly hits = new Map<string, number>();

  increment(key: string, _ttl: number, limit: number) {
    const totalHits = (this.hits.get(key) ?? 0) + 1;
    this.hits.set(key, totalHits);
    return Promise.resolve({
      totalHits,
      timeToExpire: 1,
      isBlocked: totalHits > limit,
      timeToBlockExpire: 1,
    });
  }
}

/** Tracks per authenticated actor, as AppThrottlerGuard does from the verified JWT subject. */
class ActorThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    return Promise.resolve(String(req.actor));
  }
}

function contextFor(
  controller: new (...args: never[]) => unknown,
  handler: Handler,
  actor: string,
): ExecutionContext {
  const headers = new Map<string, unknown>();
  const response = {
    header: (name: string, value: unknown) => headers.set(name, value),
  };
  return {
    getClass: () => controller,
    getHandler: () => handler,
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => ({ actor, headers: {} }),
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
}

async function guardWithTier(limit: number) {
  const storage = new CountingStorage();
  const guard = new ActorThrottlerGuard(
    { throttlers: [{ name: 'short', ttl: 1000, limit }] },
    storage,
    new Reflector(),
  );
  await guard.onModuleInit();
  return { guard, storage };
}

describe('BP-ASSESSMENT-POLICY-001 FR-001 rate-limit buckets', () => {
  it('declares no limit or window: every tier keeps the shared value', () => {
    for (const handler of [publish, supersede, preview]) {
      expect(
        Array.from(ACADEMIC_ASSESSMENT_THROTTLE_TIERS).length,
      ).toBeGreaterThan(0);
      for (const tier of ACADEMIC_ASSESSMENT_THROTTLE_TIERS) {
        expect(
          Reflect.getMetadata(`THROTTLER:LIMIT${tier}`, handler),
        ).toBeUndefined();
        expect(
          Reflect.getMetadata(`THROTTLER:TTL${tier}`, handler),
        ).toBeUndefined();
        expect(
          typeof Reflect.getMetadata(`THROTTLER:KEY_GENERATOR${tier}`, handler),
        ).toBe('function');
      }
    }
  });

  it('covers exactly the shared tier names', () => {
    expect([...ACADEMIC_ASSESSMENT_THROTTLE_TIERS]).toEqual([
      'short',
      'medium',
      'long',
    ]);
  });

  it('leaves the read routes on the default per-route counters', () => {
    expect(
      Array.from(ACADEMIC_ASSESSMENT_THROTTLE_TIERS).length,
    ).toBeGreaterThan(0);
    for (const tier of ACADEMIC_ASSESSMENT_THROTTLE_TIERS) {
      expect(
        Reflect.getMetadata(`THROTTLER:KEY_GENERATOR${tier}`, listPolicies),
      ).toBeUndefined();
    }
  });

  it('keys publish and supersede to one bucket per actor and tier', () => {
    const context = {} as ExecutionContext;
    const keyOf = (handler: Handler, actor: string, tier: string) =>
      (
        Reflect.getMetadata(`THROTTLER:KEY_GENERATOR${tier}`, handler) as (
          c: ExecutionContext,
          tracker: string,
          name: string,
        ) => string
      )(context, actor, tier);

    expect(keyOf(publish, 'actor-a', 'short')).toBe(
      keyOf(supersede, 'actor-a', 'short'),
    );
    expect(keyOf(publish, 'actor-a', 'short')).toBe(
      assessmentBucketKey(ASSESSMENT_POLICY_WRITE_BUCKET, 'actor-a', 'short'),
    );
    expect(keyOf(preview, 'actor-a', 'short')).toBe(
      assessmentBucketKey(ASSESSMENT_PREVIEW_BUCKET, 'actor-a', 'short'),
    );
    // Separate buckets, separate actors and separate tiers never share a counter.
    expect(keyOf(preview, 'actor-a', 'short')).not.toBe(
      keyOf(publish, 'actor-a', 'short'),
    );
    expect(keyOf(publish, 'actor-b', 'short')).not.toBe(
      keyOf(publish, 'actor-a', 'short'),
    );
    expect(keyOf(publish, 'actor-a', 'medium')).not.toBe(
      keyOf(publish, 'actor-a', 'short'),
    );
  });

  it('refuses a supersede once the actor spent the shared policy-write budget on publish', async () => {
    const { guard } = await guardWithTier(2);
    const policy = AcademicAssessmentPolicyController;

    await expect(
      guard.canActivate(contextFor(policy, publish, 'actor-a')),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(contextFor(policy, publish, 'actor-a')),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(contextFor(policy, supersede, 'actor-a')),
    ).rejects.toBeInstanceOf(ThrottlerException);
  });

  it('keeps the preview budget and another actor untouched by an exhausted policy-write bucket', async () => {
    const { guard } = await guardWithTier(1);
    const policy = AcademicAssessmentPolicyController;
    const read = AcademicAssessmentReadController;

    await guard.canActivate(contextFor(policy, publish, 'actor-a'));
    await expect(
      guard.canActivate(contextFor(policy, publish, 'actor-a')),
    ).rejects.toBeInstanceOf(ThrottlerException);

    await expect(
      guard.canActivate(contextFor(read, preview, 'actor-a')),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(contextFor(policy, supersede, 'actor-b')),
    ).resolves.toBe(true);
  });

  it('answers 429 when the per-actor preview bucket is exhausted', async () => {
    const { guard } = await guardWithTier(1);
    const read = AcademicAssessmentReadController;

    await guard.canActivate(contextFor(read, preview, 'actor-a'));
    const refused = guard.canActivate(contextFor(read, preview, 'actor-a'));
    await expect(refused).rejects.toBeInstanceOf(ThrottlerException);
    await expect(refused).rejects.toMatchObject({ status: 429 });
  });
});
