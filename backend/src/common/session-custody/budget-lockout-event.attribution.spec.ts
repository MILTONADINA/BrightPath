import { Logger } from '@nestjs/common';
import { asPrisma } from '../testing/in-memory-where';
import { recordLockoutEvent } from './budget-lockout-event.helper';
import { MemoryThrottlerStorage } from './login-chain.spec-helper';

// INV-SEC-253: attribution is best-effort; a missing mailbox or unavailable
// lookup must preserve the existing platform-only refusal fact.
describe('lockout attribution unavailable and absent identifier', () => {
  const create = jest.fn().mockResolvedValue({ id: 'fact-1' });
  const query = jest.fn();
  const prisma = asPrisma({
    $queryRaw: query,
    control_plane_audit_facts: { create },
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  async function record(identifier: string | null) {
    await expect(
      recordLockoutEvent(
        { storage: new MemoryThrottlerStorage(), prisma },
        {
          routeClass: 'login',
          ceiling: 'global',
          identifier,
          address: '203.0.113.7',
          windowSeconds: 60,
        },
        {},
      ),
    ).resolves.toBeUndefined();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      data: {
        action: 'auth.budget_ceiling_tripped',
        resource_type: 'login_budget',
        resource_id: null,
        outcome_code: 'REFUSED_GLOBAL',
        actor_id: null,
        details: {
          tenant_id: null,
          route_class: 'login',
          ceiling: 'global',
          window_seconds: 60,
          identifier_hash: null,
          source_hash: null,
        },
      },
      select: { id: true },
    });
  }

  it.each([null, ''])(
    'writes the platform fact without querying for %j',
    async (identifier) => {
      await record(identifier);
      expect(query).not.toHaveBeenCalled();
      expect(Logger.prototype.warn).not.toHaveBeenCalled();
    },
  );

  it('writes the platform fact after a failed lookup without logging its payload', async () => {
    query.mockRejectedValueOnce(new Error('private lookup payload'));
    await record('owner@school.test');
    expect(query).toHaveBeenCalledTimes(1);
    expect(Logger.prototype.warn).toHaveBeenCalledTimes(1);
    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      'lockout tenant attribution unavailable',
    );
  });
});
