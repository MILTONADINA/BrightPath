import {
  DirectBearerCapability,
  FILE_ROUTE_REVOCATION_CLAIMS,
  FileAuthorityBinding,
  FileProxyRevalidationGate,
  compareFileAuthority,
  decideDirectCapabilityRenewal,
  directCapabilityHonouredByProvider,
  directCapabilityRevocationEffect,
} from './file-proxy-revalidation.policy';

const bound: FileAuthorityBinding = Object.freeze({
  principalId: 'principal-a',
  relationshipId: 'rel-a',
  tenantId: 'tenant-a',
  schoolId: 'school-1',
  purpose: 'ASSIGNMENT_READ',
  objectKey: 'obj-1',
  objectVersion: 'v1',
  profileGeneration: 7,
});

const decl = { profileId: 'p1', maxBytes: 100, maxMillis: 1000 };

function gateWith(
  current: () => FileAuthorityBinding | null | Promise<never>,
  clock = { t: 0 },
  declaration: typeof decl | null = decl,
) {
  const resolver = jest.fn(
    async () => current() as FileAuthorityBinding | null,
  );
  const gate = new FileProxyRevalidationGate(
    bound,
    declaration,
    resolver,
    () => clock.t,
  );
  return { gate, resolver, clock };
}

describe('FR-010 proxy revalidates every dimension', () => {
  it.each<[keyof FileAuthorityBinding, unknown, string]>([
    ['principalId', 'principal-b', 'PRINCIPAL'],
    ['relationshipId', 'rel-b', 'RELATIONSHIP'],
    ['tenantId', 'tenant-b', 'SCOPE'],
    ['schoolId', 'school-2', 'SCOPE'],
    ['purpose', 'EXPORT', 'PURPOSE'],
    ['objectKey', 'obj-2', 'OBJECT'],
    ['objectVersion', 'v2', 'OBJECT'],
    ['profileGeneration', 8, 'PROFILE_GENERATION'],
  ])('a changed %s is a %s mismatch', (field, value, dimension) => {
    const cmp = compareFileAuthority(bound, {
      ...bound,
      [field]: value,
    } as FileAuthorityBinding);
    expect(cmp).toEqual({
      ok: false,
      reason: 'MISMATCH',
      dimensions: [dimension],
    });
  });

  it('a missing current authority is a revocation', () => {
    expect(compareFileAuthority(bound, null)).toEqual({
      ok: false,
      reason: 'REVOKED',
    });
    expect(compareFileAuthority(bound, { ...bound })).toEqual({ ok: true });
  });
});

describe('FR-010 proxy boundaries', () => {
  it('revalidates before the first byte and refuses chunks before it', async () => {
    const { gate, resolver } = gateWith(() => bound);
    const early = await gate.beforeChunk(10);
    expect(early).toMatchObject({
      proceed: false,
      reason: 'FIRST_BYTE_NOT_REVALIDATED',
    });
    expect(resolver).not.toHaveBeenCalled();
  });

  it('stops before the first byte when authority was revoked before the stream', async () => {
    const { gate } = gateWith(() => null);
    const d = await gate.beforeFirstByte();
    expect(d).toMatchObject({
      proceed: false,
      boundary: 'FIRST_BYTE',
      reason: 'REVOKED',
      deliveredBytes: 0,
    });
  });

  it('revalidates at every request and range boundary', async () => {
    const { gate, resolver } = gateWith(() => bound);
    await gate.beforeFirstByte();
    await gate.beforeRequest('REQUEST');
    await gate.beforeRequest('RANGE');
    expect(resolver).toHaveBeenCalledTimes(3);
  });

  it('revalidates a chunk only when the byte budget would be crossed', async () => {
    const { gate, resolver } = gateWith(() => bound);
    await gate.beforeFirstByte();
    for (let i = 0; i < 4; i += 1) {
      const d = await gate.beforeChunk(25);
      expect(d).toEqual({ proceed: true, revalidated: false });
      gate.recordDelivered(25);
    }
    expect(resolver).toHaveBeenCalledTimes(1);
    const fifth = await gate.beforeChunk(25);
    expect(fifth).toEqual({ proceed: true, revalidated: true });
    expect(resolver).toHaveBeenCalledTimes(2);
  });

  it('revalidates a chunk once the time budget has elapsed', async () => {
    const clock = { t: 0 };
    const { gate, resolver } = gateWith(() => bound, clock);
    await gate.beforeFirstByte();
    clock.t = 1000;
    expect(await gate.beforeChunk(1)).toEqual({
      proceed: true,
      revalidated: true,
    });
    expect(resolver).toHaveBeenCalledTimes(2);
  });

  it('a mid-stream revocation stops before the next boundary; delivered bytes are not recalled', async () => {
    let current: FileAuthorityBinding | null = bound;
    const { gate } = gateWith(() => current);
    await gate.beforeFirstByte();
    await gate.beforeChunk(100);
    gate.recordDelivered(100);
    current = null;
    const d = await gate.beforeChunk(1);
    expect(d).toMatchObject({
      proceed: false,
      boundary: 'CHUNK',
      reason: 'REVOKED',
      deliveredBytes: 100,
      recallable: false,
    });
    if (!d.proceed) expect(d.auditStatement).toMatch(/not recalled/);
    // Sticky: even restored authority does not resume this gate.
    current = bound;
    expect(await gate.beforeChunk(1)).toMatchObject({
      proceed: false,
      reason: 'ALREADY_STOPPED',
    });
    expect(await gate.beforeRequest()).toMatchObject({
      proceed: false,
      reason: 'ALREADY_STOPPED',
    });
    expect(gate.isStopped).toBe(true);
  });

  it('a narrowed profile generation stops at the next boundary', async () => {
    let current: FileAuthorityBinding = bound;
    const { gate } = gateWith(() => current);
    await gate.beforeFirstByte();
    current = { ...bound, profileGeneration: 8 };
    expect(await gate.beforeRequest('RANGE')).toMatchObject({
      proceed: false,
      reason: 'MISMATCH',
      dimensions: ['PROFILE_GENERATION'],
    });
  });

  it('fails closed when authority cannot be resolved', async () => {
    const { gate } = gateWith(
      () => Promise.reject(new Error('db down')) as Promise<never>,
    );
    expect(await gate.beforeFirstByte()).toMatchObject({
      proceed: false,
      reason: 'AUTHORITY_UNAVAILABLE',
    });
  });

  it('refuses a stream with no profile boundary declaration and an oversized chunk', async () => {
    const none = gateWith(() => bound, { t: 0 }, null);
    expect(await none.gate.beforeFirstByte()).toMatchObject({
      proceed: false,
      reason: 'NO_BOUNDARY_DECLARATION',
    });
    const big = gateWith(() => bound);
    await big.gate.beforeFirstByte();
    expect(await big.gate.beforeChunk(101)).toMatchObject({
      proceed: false,
      reason: 'CHUNK_EXCEEDS_BOUNDARY',
    });
  });
});

describe('FR-010 direct bearer capability is expiry-bounded only', () => {
  const cap = (
    providerInvalidation: 'SUPPORTED' | 'UNSUPPORTED',
  ): DirectBearerCapability => ({
    kind: 'DIRECT_BEARER',
    binding: bound,
    issuedAt: new Date('2026-11-12T10:00:00Z'),
    expiresAt: new Date('2026-11-12T10:05:00Z'),
    providerInvalidation,
  });

  it('never claims continuous recheck or recall', () => {
    const effect = directCapabilityRevocationEffect(cap('UNSUPPORTED'));
    expect(effect).toMatchObject({
      renewal: 'DENIED',
      newWork: 'DENIED',
      continuousRecheck: false,
      fetchableUntil: 'EXPIRY',
      requestProviderInvalidation: false,
      bytesRecalled: false,
    });
    expect(
      directCapabilityRevocationEffect(cap('SUPPORTED')).fetchableUntil,
    ).toBe('PROVIDER_INVALIDATION_OR_EXPIRY');
    expect(FILE_ROUTE_REVOCATION_CLAIMS.claimsContinuousRecheckForDirect).toBe(
      false,
    );
    expect(FILE_ROUTE_REVOCATION_CLAIMS.claimsRecall).toBe(false);
  });

  it('the provider keeps honouring an unexpired capability after revocation unless invalidation is confirmed', () => {
    const during = new Date('2026-11-12T10:02:00Z');
    expect(
      directCapabilityHonouredByProvider(cap('UNSUPPORTED'), during, true),
    ).toBe(true);
    expect(
      directCapabilityHonouredByProvider(cap('SUPPORTED'), during, false),
    ).toBe(true);
    expect(
      directCapabilityHonouredByProvider(cap('SUPPORTED'), during, true),
    ).toBe(false);
    expect(
      directCapabilityHonouredByProvider(
        cap('UNSUPPORTED'),
        new Date('2026-11-12T10:05:00Z'),
        false,
      ),
    ).toBe(false);
  });

  it('renewal needs current authority', async () => {
    expect(
      await decideDirectCapabilityRenewal(cap('UNSUPPORTED'), async () => null),
    ).toEqual({
      ok: false,
      reason: 'REVOKED',
    });
    expect(
      await decideDirectCapabilityRenewal(
        cap('UNSUPPORTED'),
        async () => bound,
      ),
    ).toEqual({ ok: true });
    expect(
      await decideDirectCapabilityRenewal(cap('UNSUPPORTED'), async () => {
        throw new Error('down');
      }),
    ).toEqual({ ok: false, reason: 'AUTHORITY_UNAVAILABLE' });
  });
});
