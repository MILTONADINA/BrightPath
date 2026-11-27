import type { Prisma } from '@prisma/client';
import { BadRequestException } from '@nestjs/common';
import {
  localePolicyDigest,
  runWithLocalePolicyIntent,
} from './locale-policy-intent.helper';
import {
  ACTOR,
  mockPrisma,
  OTHER_ACTOR,
  SCHOOL,
  TENANT,
} from './locale-policy-fixtures.spec-helper';
import { LOCALE_POLICY_OPERATIONS } from './locale-policy-operations.catalogue';
import {
  LocalePolicyRefusalException,
  requireIntentId,
} from './locale-policy-request';

/**
 * FR-003 (BP-GLOBAL-AC-004): every effectful mutation declares ZERO_OR_ONE bound
 * to catalogue operation, intent, actor/scope and semantic digest; a retry
 * replays the first server-issued effect and a reused intent with a different
 * request is refused before any write.
 */
const scope = (digest: string, actorId = ACTOR) => ({
  tenantId: TENANT,
  organizationId: SCHOOL,
  actorId,
  operation: 'LOCALE_SUBJECT_CREATE' as const,
  intentId: 'intent-subject-01',
  digest,
});

describe('FR-003 per-operation ZERO_OR_ONE intent contract', () => {
  it('[BP-GLOBAL-AC-004 FR-003] declares ZERO_OR_ONE for every mutation and NONE for every read', () => {
    expect(Array.from(LOCALE_POLICY_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of LOCALE_POLICY_OPERATIONS) {
      const isRead = op.id.endsWith('_READ');
      expect(op.idempotency).toBe(isRead ? 'NONE' : 'ZERO_OR_ONE');
    }
  });

  it('[BP-GLOBAL-AC-004 FR-003] digest names the effect, not the attempt: intent id is excluded, body fields are not', () => {
    const a = localePolicyDigest('LOCALE_SUBJECT_CREATE', SCHOOL, {
      intent_id: 'one-intent-1',
      name: 'Math',
    });
    const b = localePolicyDigest('LOCALE_SUBJECT_CREATE', SCHOOL, {
      name: 'Math',
      intent_id: 'two-intent-2',
    });
    const c = localePolicyDigest('LOCALE_SUBJECT_CREATE', SCHOOL, {
      intent_id: 'one-intent-1',
      name: 'Maths',
    });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(
      localePolicyDigest('LOCALE_SUBJECT_ARCHIVE', SCHOOL, { name: 'Math' }),
    ).not.toBe(a);
  });

  it('[BP-GLOBAL-AC-004 FR-003] runs the effect once and records its response under the intent', async () => {
    const db = mockPrisma();
    const effect = jest.fn().mockResolvedValue({ id: 'x' });
    await runWithLocalePolicyIntent(
      db as unknown as Prisma.TransactionClient,
      scope('d1'),
      effect,
    );
    expect(effect).toHaveBeenCalledTimes(1);
    expect(db.locale_policy_effect_intents.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        operation: 'LOCALE_SUBJECT_CREATE',
        intent_id: 'intent-subject-01',
        effect_digest: 'd1',
        actor_id: ACTOR,
      }),
    });
  });

  it('[BP-GLOBAL-AC-004 FR-003] replays the stored response with no new effect on a retry', async () => {
    const db = mockPrisma();
    db.locale_policy_effect_intents.findUnique.mockResolvedValue({
      effect_digest: 'd1',
      actor_id: ACTOR,
      response: { id: 'first' },
    });
    const effect = jest.fn();
    await expect(
      runWithLocalePolicyIntent(
        db as unknown as Prisma.TransactionClient,
        scope('d1'),
        effect,
      ),
    ).resolves.toEqual({ id: 'first' });
    expect(effect).not.toHaveBeenCalled();
    expect(db.locale_policy_effect_intents.create).not.toHaveBeenCalled();
  });

  it('[BP-GLOBAL-AC-004 FR-003] refuses the same intent with a different request or a different actor', async () => {
    const db = mockPrisma();
    db.locale_policy_effect_intents.findUnique.mockResolvedValue({
      effect_digest: 'd1',
      actor_id: ACTOR,
      response: {},
    });
    const effect = jest.fn();
    await expect(
      runWithLocalePolicyIntent(
        db as unknown as Prisma.TransactionClient,
        scope('d2'),
        effect,
      ),
    ).rejects.toBeInstanceOf(LocalePolicyRefusalException);
    await expect(
      runWithLocalePolicyIntent(
        db as unknown as Prisma.TransactionClient,
        scope('d1', OTHER_ACTOR),
        effect,
      ),
    ).rejects.toBeInstanceOf(LocalePolicyRefusalException);
    expect(effect).not.toHaveBeenCalled();
  });

  it('[BP-GLOBAL-AC-004 FR-003] requires the Idempotency-Key header, when sent, to equal the body intent', () => {
    expect(requireIntentId(undefined, 'intent-abc-123')).toBe('intent-abc-123');
    expect(() => requireIntentId('other-key-000', 'intent-abc-123')).toThrow(
      BadRequestException,
    );
    expect(() => requireIntentId(undefined, 'bad')).toThrow(
      BadRequestException,
    );
  });
});
