import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
  API_REPLAY_WINDOW_FLOOR_MS,
  loadApiReplayConfig,
  retainUntilFor,
} from './api-replay-window.config';
import { runApiReplayIntent } from './api-replay-intent-transaction.helper';
import { resolveApiReplayPolicy } from './api-replay-policy.decorator';
import { businessEffect, FakeReplayDb } from './api-replay.spec-helper';

const DAY = 86_400_000;

describe('FR-008 replay window is a named configuration value with a retention floor', () => {
  it('BP-BLUEPRINT-0391-001 FR-008 defaults the window to the O-56-1 floor and refuses an unconfigured retention', () => {
    expect(loadApiReplayConfig({})).toEqual({
      maxReplayWindowMs: API_REPLAY_WINDOW_FLOOR_MS,
      refusal: 'RETENTION_NOT_CONFIGURED',
    });
  });

  it('BP-BLUEPRINT-0391-001 FR-008 refuses a window below the floor and a malformed window', () => {
    expect(
      loadApiReplayConfig({ [API_REPLAY_WINDOW_ENV]: String(DAY - 1) }).refusal,
    ).toBe('WINDOW_BELOW_FLOOR');
    expect(loadApiReplayConfig({ [API_REPLAY_WINDOW_ENV]: '1h' }).refusal).toBe(
      'WINDOW_INVALID',
    );
  });

  it('BP-BLUEPRINT-0391-001 FR-008 refuses a retention that is not strictly longer than the window', () => {
    const env = {
      [API_REPLAY_WINDOW_ENV]: String(2 * DAY),
      [API_REPLAY_RETENTION_ENV]: String(2 * DAY),
    };
    expect(loadApiReplayConfig(env).refusal).toBe(
      'RETENTION_NOT_BEYOND_WINDOW',
    );
  });

  it('BP-BLUEPRINT-0391-001 FR-008 admits a retention beyond the window and derives retain_until from it', () => {
    const cfg = loadApiReplayConfig({
      [API_REPLAY_WINDOW_ENV]: String(DAY),
      [API_REPLAY_RETENTION_ENV]: String(3 * DAY),
    });
    expect(cfg).toEqual({ maxReplayWindowMs: DAY, retentionMs: 3 * DAY });
    expect(retainUntilFor(cfg, new Date(0))?.getTime()).toBe(3 * DAY);
  });

  it('BP-BLUEPRINT-0391-001 FR-008 the intent primitive refuses to reserve without an admitted retention (no invented duration)', async () => {
    const policy = resolveApiReplayPolicy({
      catalogueOperationId: 'TEST.CREATE',
      semantic: 'CREATE',
      schoolScoped: false,
      digestVersion: 1,
    });
    const err = await runApiReplayIntent(
      new FakeReplayDb() as never,
      loadApiReplayConfig({}),
      policy,
      {
        tenantId: 't',
        organizationId: null,
        intentId: 'i',
        idempotencyKey: 'k',
        semanticDigest: 'd',
        baseVersions: {},
      },
      businessEffect('t', 'i'),
    ).catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_WINDOW_NOT_CONFIGURED,
    );
  });
});
