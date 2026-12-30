import { isCeremonyRowAdmitted } from './ceremony-catalogue';
import { decideUnlink } from './identity-link-policy.helper';

// FR-007 (BP-IDENTITY-UNLINK-001): remove one provider identity without
// stranding the account; never detach another person's identity; disabled.

const ME = '30000000-0000-4000-8000-000000000071';
const OTHER = '30000000-0000-4000-8000-000000000072';
const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };

describe('FR-007 identity unlink', () => {
  it('is never admitted in release 1', () => {
    expect(isCeremonyRowAdmitted('BP-IDENTITY-UNLINK-001', ON)).toBe(false);
  });

  it('protects the last factor', () => {
    const only = { id: 'l1', principalId: ME };
    expect(
      decideUnlink({
        actorPrincipalId: ME,
        target: only,
        actorActiveLinks: [only],
      }),
    ).toEqual({
      ok: false,
      reason: 'LAST_FACTOR',
    });
  });

  it("never detaches another person's identity", () => {
    const theirs = { id: 'l9', principalId: OTHER };
    expect(
      decideUnlink({
        actorPrincipalId: ME,
        target: theirs,
        actorActiveLinks: [{ id: 'l1', principalId: ME }],
      }),
    ).toMatchObject({ reason: 'NOT_OWNER' });
  });

  it('allows removing one of two identities', () => {
    const a = { id: 'l1', principalId: ME };
    const b = { id: 'l2', principalId: ME };
    expect(
      decideUnlink({
        actorPrincipalId: ME,
        target: a,
        actorActiveLinks: [a, b],
      }),
    ).toEqual({ ok: true });
  });

  it('refuses an unknown link', () => {
    expect(
      decideUnlink({
        actorPrincipalId: ME,
        target: null,
        actorActiveLinks: [],
      }),
    ).toMatchObject({
      reason: 'NOT_FOUND',
    });
  });
});
