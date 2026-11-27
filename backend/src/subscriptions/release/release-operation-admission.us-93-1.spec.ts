import {
  ACTIVE_RELEASE_PROFILE,
  RELEASE_OPERATION_CATALOGUE,
  admitOperation,
  type ReleaseProfileSnapshot,
} from './release-operation-catalogue';

/** US-93.1, FR-001, FR-002: distinct atomic contracts; labels admit nothing. */
describe('US-93.1 / FR-001 / FR-002 release operation admission', () => {
  const saasProfile: ReleaseProfileSnapshot = {
    profile_id: 'fixture-saas',
    enabled_operation_ids: [
      'saas.subscription.cancel',
      'SAAS',
      'saas.*',
      'BP-BLUEPRINT-0487-001',
    ],
    granted_groups: ['SAAS'],
    labels: ['SAAS', 'plan:premium', 'BP-BLUEPRINT-0487-001'],
    signed_decision: true,
  };

  it('US-93.1 SaaS label leaves account-link and release-activation denied', () => {
    expect(admitOperation('account.identity.link', saasProfile).admitted).toBe(
      false,
    );
    expect(
      admitOperation('release.activation.apply', saasProfile).admitted,
    ).toBe(false);
    expect(
      admitOperation('saas.subscription.cancel', saasProfile).admitted,
    ).toBe(true);
  });

  it('US-93.1 enabling an id without its group authority stays denied', () => {
    const r = admitOperation('account.identity.link', {
      ...saasProfile,
      enabled_operation_ids: ['account.identity.link'],
    });
    expect(r).toEqual({
      admitted: false,
      refusals: ['GROUP_AUTHORITY_ABSENT'],
    });
  });

  it('FR-002 family labels and wildcards never match an operation', () => {
    expect(
      admitOperation('saas.subscription.renew', saasProfile).refusals,
    ).toContain('NOT_ENABLED');
    expect(admitOperation('SAAS', saasProfile).refusals).toEqual([
      'NOT_CATALOGUED',
    ]);
  });

  it('FR-001 every operation belongs to exactly one of three groups with its own row', () => {
    const ids = RELEASE_OPERATION_CATALOGUE.map(
      (b) => b.catalogue_operation_id,
    );
    expect(new Set(ids).size).toBe(ids.length);
    const groups = new Set(RELEASE_OPERATION_CATALOGUE.map((b) => b.group));
    expect([...groups].sort()).toEqual([
      'ACCOUNT_IDENTITY',
      'RELEASE_CONTROL',
      'SAAS',
    ]);
    for (const b of RELEASE_OPERATION_CATALOGUE) {
      expect(b.requirement_id).toMatch(/^BP-/);
      expect(b.acceptance_id).toMatch(/-AC-001$/);
      expect(b.authority).toBeTruthy();
    }
  });

  it('FR-002 the active profile admits nothing while no signed profile exists', () => {
    expect(Array.from(RELEASE_OPERATION_CATALOGUE).length).toBeGreaterThan(0);
    for (const b of RELEASE_OPERATION_CATALOGUE) {
      expect(
        admitOperation(b.catalogue_operation_id, ACTIVE_RELEASE_PROFILE)
          .admitted,
      ).toBe(false);
    }
  });

  it('FR-003 a prototype binding is never admitted even when listed', () => {
    const r = admitOperation('saas.subscription.create', {
      ...saasProfile,
      enabled_operation_ids: ['saas.subscription.create'],
    });
    expect(r.admitted).toBe(false);
  });
});
