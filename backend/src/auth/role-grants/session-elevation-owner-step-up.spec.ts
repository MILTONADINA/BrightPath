/** Feature 30 FR-049: the owner step-up answers only for the acting session. */
import { SessionElevationTenantOwnerStepUp } from './session-elevation-owner-step-up';
import { NOW } from './authority-source.spec-helper';

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

function setup(binding: { userId: string; tenantId: string }, live = true) {
  const isElevated = jest.fn(() => Promise.resolve(live));
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'handle' },
      store: {
        load: () =>
          Promise.resolve({
            binding: { ...binding, sessionId: 's', generation: 1 },
          }),
      },
      crypto: { digestHandle: () => 'digest' },
    },
    purposeElevation: { isElevated },
  };
  const source = new SessionElevationTenantOwnerStepUp(runtime as never);
  return { source, isElevated };
}

const request = (userId = 'p1', tenant_id = 't1') =>
  ({ __bff: true, user: { userId, tenant_id }, headers: {} }) as never;
const ask = (source: SessionElevationTenantOwnerStepUp, req?: never) =>
  source.latestStepUp('p1', 't1', 'school.create', undefined, {
    request: req,
    now: NOW,
  });

describe('SessionElevationTenantOwnerStepUp', () => {
  it('reports the live TENANT_LIFECYCLE elevation of the acting session', async () => {
    const w = setup({ userId: 'p1', tenantId: 't1' });
    await expect(ask(w.source, request())).resolves.toMatchObject({
      personId: 'p1',
      tenantId: 't1',
      capability: 'school.create',
      factor: 'TOTP',
      verifiedAt: NOW,
    });
    expect(w.isElevated).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'p1' }),
      'TENANT_LIFECYCLE',
    );
  });

  it('answers null without a live elevation', async () => {
    const w = setup({ userId: 'p1', tenantId: 't1' }, false);
    await expect(ask(w.source, request())).resolves.toBeNull();
  });

  it.each([
    ['another principal', { userId: 'p2', tenantId: 't1' }],
    ['another tenant', { userId: 'p1', tenantId: 't2' }],
  ])('answers null for a session of %s', async (_case, binding) => {
    const w = setup(binding);
    const acting = request(binding.userId, binding.tenantId);
    await expect(ask(w.source, acting)).resolves.toBeNull();
    expect(w.isElevated).not.toHaveBeenCalled();
  });

  it('answers null for an unresolvable session, no request and no runtime', async () => {
    const w = setup({ userId: 'p1', tenantId: 't1' });
    await expect(ask(w.source, { headers: {} } as never)).resolves.toBeNull();
    await expect(ask(w.source)).resolves.toBeNull();
    await expect(
      ask(new SessionElevationTenantOwnerStepUp(), request()),
    ).resolves.toBeNull();
    expect(w.isElevated).not.toHaveBeenCalled();
  });
});
