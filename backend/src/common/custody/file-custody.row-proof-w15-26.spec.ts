import { randomUUID } from 'node:crypto';
import {
  FileAuthorityBinding,
  FileProxyRevalidationGate,
  directCapabilityHonouredByProvider,
  directCapabilityRevocationEffect,
} from './file-proxy-revalidation.policy';
import {
  deliveredBytesNotice,
  irrecoverableExposure,
  REVOCATION_BOUNDARY_STATEMENT,
  validateBoundaryDeclaration,
} from './file-exposure-boundary.policy';
import {
  checkTransferRequest,
  decideCapabilityReacquisition,
  decideTransferAnomaly,
  toPersistableCheckpoint,
  TransferAnomaly,
  TransferRequest,
} from './file-transfer-checkpoint.helper';
import {
  assertNoAuthorityBearingUrl,
  selectServerObjectPath,
} from '../../storage/storage-transfer.helper';

const authority: FileAuthorityBinding = {
  principalId: 'principal-a',
  relationshipId: 'relationship-a',
  tenantId: 'tenant-a',
  schoolId: 'school-a',
  purpose: 'DOCUMENT_READ',
  objectKey: 'object-a',
  objectVersion: 'version-a',
  profileGeneration: 1,
};
const declaration = { profileId: 'test-profile', maxBytes: 64, maxMillis: 100 };
const checkpoint = {
  reservationRef: 'reservation_opaque',
  acknowledgedOffset: 32,
  totalBytes: 128,
};
const binding = { authority, operation: 'UPLOAD' as const, expectedBytes: 128 };
const request: TransferRequest = {
  principalId: authority.principalId,
  tenantId: authority.tenantId,
  schoolId: authority.schoolId,
  purpose: authority.purpose,
  objectKey: authority.objectKey,
  operation: 'UPLOAD',
  offset: 32,
  length: 32,
};

it('BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN (policy-class evidence only: the wired NestJS proxy stream and real provider-side invalidation are not exercised): rechecks every authority dimension at first byte and request/range/chunk boundaries', async () => {
  const changes: Partial<FileAuthorityBinding>[] = [
    { principalId: 'other' },
    { relationshipId: 'other' },
    { tenantId: 'tenant-b' },
    { schoolId: 'school-b' },
    { purpose: 'EXPORT' },
    { objectKey: 'other' },
    { objectVersion: 'other' },
    { profileGeneration: 2 },
  ];
  for (const change of changes) {
    let current = { ...authority };
    const resolve = async () => current;
    for (const boundary of [
      'FIRST_BYTE',
      'REQUEST',
      'RANGE',
      'CHUNK',
      'TIME',
    ] as const) {
      current = { ...authority };
      let now = 0;
      const gate = new FileProxyRevalidationGate(
        authority,
        declaration,
        resolve,
        () => now,
      );
      if (boundary !== 'FIRST_BYTE') {
        expect((await gate.beforeFirstByte()).proceed).toBe(true);
        const bytes = boundary === 'TIME' ? 1 : 64;
        expect((await gate.beforeChunk(bytes)).proceed).toBe(true);
        gate.recordDelivered(bytes);
      }
      current = { ...authority, ...change };
      if (boundary === 'TIME') now = 100;
      const result =
        boundary === 'FIRST_BYTE'
          ? await gate.beforeFirstByte()
          : boundary === 'REQUEST' || boundary === 'RANGE'
            ? await gate.beforeRequest(boundary)
            : await gate.beforeChunk(1);
      expect(result).toMatchObject({
        proceed: false,
        reason: 'MISMATCH',
        recallable: false,
      });
      expect((await gate.beforeChunk(1)).proceed).toBe(false);
    }
  }
  const cap = {
    kind: 'DIRECT_BEARER' as const,
    binding: authority,
    issuedAt: new Date(0),
    expiresAt: new Date(100),
    providerInvalidation: 'UNSUPPORTED' as const,
  };
  expect(directCapabilityHonouredByProvider(cap, new Date(99), true)).toBe(
    true,
  );
  expect(directCapabilityHonouredByProvider(cap, new Date(100), false)).toBe(
    false,
  );
  expect(
    directCapabilityHonouredByProvider(
      { ...cap, providerInvalidation: 'SUPPORTED' },
      new Date(99),
      true,
    ),
  ).toBe(false);
  expect(directCapabilityRevocationEffect(cap)).toMatchObject({
    continuousRecheck: false,
    bytesRecalled: false,
    fetchableUntil: 'EXPIRY',
  });
});

it('BP-FILE-REVOCATION-BOUNDARY-001 FR-011 NOT_PROVEN (audit and incident obligations only checked as exported constants): requires explicit exposure budgets and states irreversible disclosure honestly', async () => {
  expect(validateBoundaryDeclaration(undefined)).toEqual({
    ok: false,
    reason: 'MISSING',
  });
  for (const maxBytes of [0, -1, 0.5, Infinity])
    expect(validateBoundaryDeclaration({ ...declaration, maxBytes }).ok).toBe(
      false,
    );
  for (const maxMillis of [0, -1, 0.5, Infinity])
    expect(validateBoundaryDeclaration({ ...declaration, maxMillis }).ok).toBe(
      false,
    );
  expect(irrecoverableExposure(declaration)).toEqual({
    maxBytes: 64,
    maxMillis: 100,
    recallable: false,
  });
  const gate = new FileProxyRevalidationGate(
    authority,
    null,
    async () => authority,
  );
  expect(await gate.beforeFirstByte()).toMatchObject({
    proceed: false,
    reason: 'NO_BOUNDARY_DECLARATION',
  });
  expect(deliveredBytesNotice('10:02')).toContain(
    'copies already downloaded cannot be recalled',
  );
  expect(REVOCATION_BOUNDARY_STATEMENT.audit).toContain(
    'delivered, buffered or in flight were not recalled',
  );
  expect(REVOCATION_BOUNDARY_STATEMENT.incident).toContain(
    'recipient retains a copy',
  );
  expect(REVOCATION_BOUNDARY_STATEMENT.claimsImmediateRevocation).toBe(false);
});

it('BP-FILE-TRANSFER-001 FR-012 NOT_PROVEN (server-side evidence only; client path and client-queue custody unproven): server selects exact object and rejects authority URLs in metadata and queues', () => {
  const reservation = { objectPath: 'server/object' };
  expect(selectServerObjectPath(reservation)).toBe(reservation.objectPath);
  for (const path of ['other/object', '', 'SERVER/object'])
    expect(() => selectServerObjectPath(reservation, path)).toThrow();
  const url = new URL(
    'https://provider.invalid/storage/v1/object/upload/sign/bucket/object',
  );
  url.searchParams.set('token', randomUUID());
  for (const context of [
    'BUSINESS_METADATA',
    'CLIENT_QUEUE',
    'AUDIT',
    'EXPORT',
    'LOG',
  ] as const) {
    expect(() =>
      assertNoAuthorityBearingUrl(
        { nested: [{ capability: url.href }] },
        context,
      ),
    ).toThrow();
    expect(() =>
      assertNoAuthorityBearingUrl(checkpoint, context),
    ).not.toThrow();
  }
  const input = { ...checkpoint, url: url.href, path: reservation.objectPath };
  expect(toPersistableCheckpoint(input)).toEqual({ ok: true, checkpoint });
});

it('BP-FILE-TRANSFER-001 FR-013 NOT_PROVEN (server-side policy evidence only; client interruption, restart and reacquisition custody unproven): swaps, anomalies and restart never authorize confirmation or widen access', async () => {
  expect(checkTransferRequest(binding, checkpoint, request)).toEqual([]);
  const swaps: [Partial<TransferRequest>, TransferAnomaly][] = [
    [{ objectKey: 'other' }, 'OBJECT_SWAPPED'],
    [{ principalId: 'other' }, 'CALLER_SWAPPED'],
    [{ tenantId: 'tenant-b' }, 'SCOPE_SWAPPED'],
    [{ schoolId: 'school-b' }, 'SCOPE_SWAPPED'],
    [{ length: 129 }, 'BYTE_MISMATCH'],
    [{ offset: 0 }, 'RANGE_MISMATCH'],
  ];
  for (const [change, anomaly] of swaps)
    expect(
      checkTransferRequest(binding, checkpoint, { ...request, ...change }),
    ).toContain(anomaly);
  const anomalies: TransferAnomaly[] = [
    ...swaps.map(([, anomaly]) => anomaly),
    'INTERRUPTED',
    'PROCESS_RESTARTED',
    'CAPABILITY_REPLAYED',
    'CAPABILITY_EXPIRED',
    'PROVIDER_OBJECT_LOST',
  ];
  for (const anomaly of anomalies) {
    const result = decideTransferAnomaly(anomaly, checkpoint);
    expect(result).toMatchObject({
      accessWidened: false,
      confirmationImplied: false,
      discardCapability: true,
    });
    expect(Object.keys(result.persist ?? {}).sort()).toEqual(
      Object.keys(checkpoint).sort(),
    );
  }
  expect(
    decideTransferAnomaly('PROVIDER_OBJECT_LOST', checkpoint).persist
      ?.acknowledgedOffset,
  ).toBe(0);
  expect(
    await decideCapabilityReacquisition(
      binding,
      checkpoint,
      checkpoint.reservationRef,
      16,
      async () => authority,
    ),
  ).toMatchObject({ reacquire: true, resumeOffset: 16 });
  expect(
    await decideCapabilityReacquisition(
      binding,
      checkpoint,
      checkpoint.reservationRef,
      32,
      async () => null,
    ),
  ).toEqual({ reacquire: false, reason: 'REVOKED' });
  expect(
    await decideCapabilityReacquisition(
      binding,
      checkpoint,
      checkpoint.reservationRef,
      32,
      async () => {
        throw new Error('unavailable');
      },
    ),
  ).toEqual({ reacquire: false, reason: 'AUTHORITY_UNAVAILABLE' });
});

it('BP-FILE-TRANSFER-001 US-26.6 NOT_PROVEN (renewal denial and LIST with an issued byte URL survive mutation): restart reauthorizes and revocation cuts a proxy without recalling delivered bytes', async () => {
  let current: FileAuthorityBinding | null = authority;
  const gate = new FileProxyRevalidationGate(
    authority,
    declaration,
    async () => current,
  );
  expect((await gate.beforeFirstByte()).proceed).toBe(true);
  expect((await gate.beforeChunk(64)).proceed).toBe(true);
  gate.recordDelivered(64);
  const persisted = JSON.parse(
    JSON.stringify(toPersistableCheckpoint(checkpoint)),
  ) as { ok: boolean; checkpoint: typeof checkpoint };
  expect(persisted).toEqual({ ok: true, checkpoint });
  current = null;
  expect(await gate.beforeChunk(1)).toMatchObject({
    proceed: false,
    reason: 'REVOKED',
    deliveredBytes: 64,
    recallable: false,
  });
  expect(
    await decideCapabilityReacquisition(
      binding,
      persisted.checkpoint,
      checkpoint.reservationRef,
      32,
      async () => current,
    ),
  ).toEqual({ reacquire: false, reason: 'REVOKED' });
  expect(gate.totalDeliveredBytes).toBe(64);
});
