import {
  admitProfileManifest,
  storedProfileStillTrusted,
  type AdmissionContext,
} from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_OPS,
  TEST_TARGET,
  manifestDigest,
  signEnvelope,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testSigner,
} from './testing/release-authority.fixtures';

const signer = testSigner('disposable-owner');
const op = TEST_OPS[0];
const other = TEST_OPS[1];
function context(): AdmissionContext {
  return {
    policy: testPolicy([{ signer, roles: ['PROFILE_SIGNER'] }]),
    policy_digest: sha256Digest('policy'),
    target: TEST_TARGET,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    catalogue_ids: TEST_CATALOGUE_IDS,
    profile_contract: testProfileContract(),
    now: new Date('2026-06-01T00:00:00Z'),
  };
}
function admit(override: object = {}, ctx = context()) {
  const digest = testProfileContract().artifact_manifest_digest;
  return admitProfileManifest(
    signEnvelope({ ...testProfileBody(digest), ...override }, [signer]),
    ctx,
    new Set([digest]),
    null,
  );
}
function findings(override: object = {}, ctx = context()) {
  const result = admit(override, ctx);
  expect(result.ok).toBe(false);
  if (result.ok)
    throw new Error('Invalid credential channel or limit admitted');
  return result.findings;
}

it('RELEASE-AUTH-AC-006 admits independently reviewed credential channels and exact limits', () => {
  const result = admit();
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.findings.join(','));
  expect(result.receipt.checks).toEqual(
    expect.arrayContaining(['CREDENTIAL_CHANNELS', 'POLICY_LIMITS']),
  );
});

it.each([
  ['null channel map', null],
  ['array channel map', []],
  ['empty channel list', { [op]: [], [other]: ['BFF_SESSION'] }],
  ['unknown channel', { [op]: ['COOKIE'], [other]: ['BFF_SESSION'] }],
  [
    'duplicate channels',
    { [op]: ['BFF_SESSION', 'BFF_SESSION'], [other]: ['BFF_SESSION'] },
  ],
  ['non-array channels', { [op]: 'BFF_SESSION', [other]: ['BFF_SESSION'] }],
])('RELEASE-AUTH-AC-006 refuses %s', (_name, credential_channels) => {
  expect(findings({ credential_channels })).toContain(
    'CREDENTIAL_CHANNELS_INVALID',
  );
});

it('RELEASE-AUTH-AC-006 refuses missing enabled-operation channels', () => {
  expect(
    findings({ credential_channels: { [other]: ['BFF_SESSION'] } }),
  ).toContain(`CREDENTIAL_CHANNELS_MISSING:${op}`);
});

it('RELEASE-AUTH-AC-006 refuses Bearer widening of a BFF-only operation', () => {
  expect(
    findings({
      credential_channels: {
        [op]: ['BFF_SESSION', 'BEARER'],
        [other]: ['BFF_SESSION'],
      },
    }),
  ).toContain(`CREDENTIAL_CHANNEL_NOT_ADMITTED:${op}`);
});

it('RELEASE-AUTH-AC-006 refuses channels for a disabled operation', () => {
  expect(
    findings({
      credential_channels: {
        [op]: ['BFF_SESSION'],
        [other]: ['BFF_SESSION'],
        [TEST_OPS[2]]: ['BFF_SESSION'],
      },
    }),
  ).toContain(`CREDENTIAL_CHANNEL_OPERATION_NOT_ENABLED:${TEST_OPS[2]}`);
});

it('RELEASE-AUTH-AC-006 refuses an operation absent from the reviewed channel matrix', () => {
  const contract = testProfileContract();
  contract.credential_channels = { [other]: ['BFF_SESSION'] };
  expect(findings({}, { ...context(), profile_contract: contract })).toContain(
    `CREDENTIAL_CHANNEL_NOT_ADMITTED:${op}`,
  );
});

it('RELEASE-AUTH-AC-006 admits native Bearer only when independently reviewed', () => {
  const contract = testProfileContract();
  contract.surface_channel = {
    surface: 'NATIVE',
    channel: 'android-production',
  };
  contract.credential_channels = { [op]: ['BEARER'], [other]: ['BEARER'] };
  expect(
    admit(
      {
        surface_channel: contract.surface_channel,
        credential_channels: { [op]: ['BEARER'], [other]: ['BEARER'] },
      },
      { ...context(), profile_contract: contract },
    ).ok,
  ).toBe(true);
});

it('RELEASE-AUTH-AC-006 permits narrowing an independently reviewed channel allowlist', () => {
  const contract = testProfileContract();
  contract.credential_channels = {
    [op]: ['BFF_SESSION', 'BEARER'],
    [other]: ['BFF_SESSION'],
  };
  expect(admit({}, { ...context(), profile_contract: contract }).ok).toBe(true);
});

it('RELEASE-AUTH-AC-006 refuses an empty independent channel allowlist', () => {
  const contract = testProfileContract();
  contract.credential_channels = { [op]: [], [other]: ['BFF_SESSION'] };
  expect(findings({}, { ...context(), profile_contract: contract })).toContain(
    `CREDENTIAL_CHANNEL_NOT_ADMITTED:${op}`,
  );
});

it.each(['credential_channels', 'policy_limits'])(
  'RELEASE-AUTH-AC-006 refuses absent required %s declarations',
  (key) => {
    const body: Record<string, unknown> = {
      ...testProfileBody(testProfileContract().artifact_manifest_digest),
    };
    delete body[key];
    const digest = testProfileContract().artifact_manifest_digest;
    const result = admitProfileManifest(
      signEnvelope({ ...body, schema: String(body.schema) }, [signer]),
      context(),
      new Set([digest]),
      null,
    );
    expect(result).toEqual({
      ok: false,
      findings: [`body:MISSING_FIELD:${key}`],
    });
  },
);

it.each([
  ['null limits', null],
  ['array limits', []],
  ['negative limit', { max_response_bytes: -1 }],
  ['fractional limit', { max_response_bytes: 1.5 }],
  ['unsafe integer', { max_response_bytes: Number.MAX_SAFE_INTEGER + 1 }],
  ['string limit', { max_response_bytes: '65536' }],
  ['boolean limit', { max_response_bytes: true }],
  ['null limit', { max_response_bytes: null }],
  ['wildcard limit', { '*': 1 }],
])('RELEASE-AUTH-AC-007 refuses %s', (_name, policy_limits) => {
  expect(findings({ policy_limits })).toContain('POLICY_LIMITS_INVALID');
});

it.each([
  ['missing reviewed limit', {}],
  ['widened limit', { max_response_bytes: 65537 }],
  ['unreviewed measured value', { max_response_bytes: 65535 }],
  ['extra limit', { max_response_bytes: 65536, upload_ttl_ms: 1 }],
])('RELEASE-AUTH-AC-007 refuses %s', (_name, policy_limits) => {
  expect(findings({ policy_limits })).toContain('POLICY_LIMITS_MISMATCH');
});

it('RELEASE-AUTH-AC-007 refuses missing independent policy limits', () => {
  const contract = Object.assign(testProfileContract(), {
    policy_limits: undefined,
  });
  expect(findings({}, { ...context(), profile_contract: contract })).toContain(
    'PROFILE_POLICY_CONTRACT_INVALID',
  );
});

it('RELEASE-AUTH-AC-007 permits zero only when independently reviewed', () => {
  const contract = {
    ...testProfileContract(),
    policy_limits: { upload_quota: 0 },
  };
  expect(
    admit(
      { policy_limits: { upload_quota: 0 } },
      {
        ...context(),
        profile_contract: contract,
      },
    ).ok,
  ).toBe(true);
});

it('RELEASE-AUTH-AC-006 stored verification refuses malformed signed channel declarations', () => {
  const body = {
    ...testProfileBody(testProfileContract().artifact_manifest_digest),
    credential_channels: null,
  };
  expect(
    storedProfileStillTrusted(
      signEnvelope(body, [signer]),
      manifestDigest(body),
      context().policy,
    ),
  ).toBeNull();
});
