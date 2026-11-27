import {
  classifyCredentialPresentation,
  evaluateCredentialAuthority,
  evaluateCredentialChannelPolicy,
  FORBIDDEN_CREDENTIAL_STORE_KINDS,
} from './credential-authority.helper';

const store = (surface: 'portal' | 'native', kind: string, holds = true) => ({
  surface,
  kind,
  location: `loc/${kind}`,
  holdsProviderCredential: holds,
});

describe('BPA-SESSION-CUSTODY FR-002 single credential authority', () => {
  it('FR-002: cookie plus Bearer is ambiguous; each alone is one channel', () => {
    expect(
      classifyCredentialPresentation({
        hasSessionCookie: true,
        hasAuthorizationHeader: true,
      }),
    ).toBe('ambiguous');
    expect(
      classifyCredentialPresentation({
        hasSessionCookie: true,
        hasAuthorizationHeader: false,
      }),
    ).toBe('bff_session');
    expect(
      classifyCredentialPresentation({
        hasSessionCookie: false,
        hasAuthorizationHeader: true,
      }),
    ).toBe('bearer');
    expect(
      classifyCredentialPresentation({
        hasSessionCookie: false,
        hasAuthorizationHeader: false,
      }),
    ).toBe('none');
  });

  it('FR-002: one approved authority per surface passes', () => {
    const v = evaluateCredentialAuthority([
      store('portal', 'bff_server_session'),
      store('native', 'platform_secure_adapter'),
    ]);
    expect(v.ok).toBe(true);
    expect(v.authorityCount).toEqual({ portal: 1, native: 1 });
  });

  it.each(FORBIDDEN_CREDENTIAL_STORE_KINDS)(
    'FR-002: a credential in %s is a forbidden second store',
    (kind) => {
      const v = evaluateCredentialAuthority([
        store('native', 'platform_secure_adapter'),
        store('native', kind),
      ]);
      expect(v.ok).toBe(false);
      expect(v.violations).toEqual([
        {
          surface: 'native',
          kind,
          location: `loc/${kind}`,
          reason: 'forbidden_store',
        },
      ]);
    },
  );

  it('FR-002: a second approved-kind authority on one surface is rejected', () => {
    const v = evaluateCredentialAuthority([
      store('portal', 'bff_server_session'),
      store('portal', 'bff_server_session'),
    ]);
    expect(v.violations.map((x) => x.reason)).toEqual(['second_authority']);
  });

  it('FR-002: the other surface kind is unapproved; stores without credentials are ignored', () => {
    const v = evaluateCredentialAuthority([
      store('portal', 'platform_secure_adapter'),
      store('portal', 'sqlite', false),
    ]);
    expect(v.violations.map((x) => x.reason)).toEqual(['unapproved_store']);
  });
});

describe('BPA-SESSION-CUSTODY FR-003 credential channels and native release', () => {
  const base = {
    profileId: 'FIRST_SCHOOL_PORTAL_V1',
    custodyAccepted: false,
    nativeReleaseEnabled: false,
  };

  it('FR-003: in FIRST_SCHOOL_PORTAL_V1 every operation names BFF_SESSION only', () => {
    const v = evaluateCredentialChannelPolicy({
      ...base,
      operations: [
        { operationId: 'a', channels: ['BFF_SESSION'], enabled: true },
        {
          operationId: 'b',
          channels: ['BFF_SESSION', 'BEARER'],
          enabled: false,
        },
        { operationId: 'c', channels: [], enabled: false },
      ],
    });
    expect(v.violations).toEqual([
      { subject: 'b', reason: 'portal_v1_non_bff_channel' },
      { subject: 'c', reason: 'no_channel' },
    ]);
  });

  it('FR-003: an enabled Bearer-class operation is refused until custody is accepted', () => {
    const ops = [
      { operationId: 'n', channels: ['NATIVE_BEARER'], enabled: true },
    ];
    const refused = evaluateCredentialChannelPolicy({
      ...base,
      profileId: 'NATIVE_V1',
      operations: ops,
    });
    expect(refused.violations).toEqual([
      { subject: 'n', reason: 'bearer_before_custody_accepted' },
    ]);
    const accepted = evaluateCredentialChannelPolicy({
      ...base,
      profileId: 'NATIVE_V1',
      custodyAccepted: true,
      operations: ops,
    });
    expect(accepted.ok).toBe(true);
  });

  it('FR-003: a disabled Bearer-class operation may exist; the native release may not be enabled', () => {
    const v = evaluateCredentialChannelPolicy({
      ...base,
      profileId: 'NATIVE_V1',
      nativeReleaseEnabled: true,
      operations: [{ operationId: 'n', channels: ['BEARER'], enabled: false }],
      rows: [
        {
          id: 'profile:NATIVE_V1',
          kind: 'profile',
          native: true,
          enabled: false,
        },
      ],
    });
    expect(v.violations).toEqual([
      {
        subject: 'NATIVE_V1',
        reason: 'native_release_before_custody_accepted',
      },
    ]);
  });
});
