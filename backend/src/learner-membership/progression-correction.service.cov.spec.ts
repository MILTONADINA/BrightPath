import { ErrorCode } from '../common/errors/error-codes';
import { ProgressionCorrectionService } from './progression-correction.service';

const scope = {
  tenantId: 't1',
  organizationId: 'org-1',
  actorId: 'actor-1',
  capability: 'progression.correct',
};

function service(tx: Record<string, unknown>, resolve: jest.Mock) {
  const prisma = {
    $transaction: jest.fn(async (fn: (client: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };
  return new ProgressionCorrectionService(
    prisma as never,
    { resolve } as never,
  );
}

const dto = {
  kind: 'correction',
  outcome: 'noted',
  reason: 'typo',
  intent_id: '00000000-0000-4000-8000-0000000000f1',
};

describe('progression correction gaps', () => {
  it('wraps a scope refusal as a proven no-effect', async () => {
    const resolve = jest.fn().mockRejectedValue(new Error('no grant'));
    const svc = service({}, resolve);
    await expect(
      svc.correct('t1', 'actor-1', 'dec-1', dto as never),
    ).rejects.toThrow('no grant');
  });

  it('refuses a replay whose digest differs and returns an identical replay', async () => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(0),
      progression_decision_corrections: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'c1',
          decision_id: 'dec-1',
          kind: 'correction',
          outcome: 'noted',
          replacement_decision_id: null,
          intent_id: dto.intent_id,
          request_digest: 'other',
          created_at: new Date('2026-11-01T00:00:00Z'),
        }),
      },
    };
    const resolve = jest.fn().mockResolvedValue(scope);
    await expect(
      service(tx, resolve).correct('t1', 'actor-1', 'dec-1', dto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('returns the stored correction when the replay digest matches', async () => {
    const created = new Date('2026-11-01T00:00:00Z');
    let digest = '';
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(0),
      progression_decision_corrections: {
        findFirst: jest.fn(async () => ({
          id: 'c1',
          decision_id: 'dec-1',
          kind: 'correction',
          outcome: 'noted',
          replacement_decision_id: null,
          intent_id: dto.intent_id,
          request_digest: digest,
          created_at: created,
        })),
      },
    };
    const { correctionRequestDigest } =
      await import('./progression-decision.helper');
    digest = correctionRequestDigest(
      scope.organizationId,
      'dec-1',
      dto as never,
    );
    const view = await service(tx, jest.fn().mockResolvedValue(scope)).correct(
      't1',
      'actor-1',
      'dec-1',
      dto as never,
    );
    expect(view).toMatchObject({
      id: 'c1',
      decision_id: 'dec-1',
      created_at: created.toISOString(),
    });
  });

  it('refuses a missing decision and a missing replacement', async () => {
    const tx = {
      $executeRaw: jest.fn().mockResolvedValue(0),
      progression_decision_corrections: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      progression_decisions: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      service(tx, jest.fn().mockResolvedValue(scope)).correct(
        't1',
        'actor-1',
        'dec-1',
        dto as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND });

    tx.progression_decisions.findFirst
      .mockResolvedValueOnce({
        id: 'dec-1',
        learner_id: 'l1',
        decided_by: 'other',
      })
      .mockResolvedValueOnce(null);
    await expect(
      service(tx, jest.fn().mockResolvedValue(scope)).correct(
        't1',
        'actor-1',
        'dec-1',
        {
          ...dto,
          replacement_decision_id: '00000000-0000-4000-8000-0000000000f2',
        } as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND });
  });
});
