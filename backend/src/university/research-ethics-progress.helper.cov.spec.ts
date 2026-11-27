import { evaluateCollectionWrite } from './research-ethics-progress.helper';

const approval = {
  approvalId: 'ap-1',
  projectId: 'project-1',
  scope: ['people'] as const,
  siteIds: ['site-1'],
  validFrom: 10,
  validTo: null,
  state: 'active' as const,
  stateChangedAt: null,
};
const request = {
  projectId: 'project-1',
  subjects: ['people'] as const,
  siteIds: ['site-1'],
  at: 20,
};

describe('evaluateCollectionWrite coverage edges', () => {
  it('denies a site the approval does not cover', () => {
    expect(
      evaluateCollectionWrite([approval], { ...request, siteIds: ['other'] })
        .allowed,
    ).toBe(false);
  });

  it('denies a revoked approval whose change instant is missing', () => {
    const verdict = evaluateCollectionWrite(
      [{ ...approval, state: 'revoked', stateChangedAt: null }],
      request,
    );
    expect(verdict.allowed).toBe(false);
  });

  it('still covers a request that happened before the revocation took effect', () => {
    expect(
      evaluateCollectionWrite(
        [{ ...approval, state: 'revoked', stateChangedAt: 50 }],
        request,
      ),
    ).toEqual({ allowed: true });
  });
});
