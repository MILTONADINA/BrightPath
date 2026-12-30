/**
 * US-26.6 acceptance: file bytes move only through the exact one-purpose
 * capability; revocation boundaries are stated honestly.
 *
 * Two tenants, two sibling schools, separately constructed authorized,
 * forbidden, revoked, sibling-school and cross-tenant actors. "Two instances"
 * are two independently constructed authority resolvers over one shared
 * authoritative store, so a decision on instance A is re-proved on instance B
 * rather than carried over in memory.
 */
import {
  CurrentFileAuthorityResolver,
  DirectBearerCapability,
  FILE_ROUTE_REVOCATION_CLAIMS,
  FileAuthorityBinding,
  FileProxyRevalidationGate,
  decideDirectCapabilityRenewal,
  directCapabilityHonouredByProvider,
  directCapabilityRevocationEffect,
} from './file-proxy-revalidation.policy';
import {
  TransferBinding,
  TransferRequest,
  checkTransferRequest,
  decideCapabilityReacquisition,
  decideTransferAnomaly,
  toPersistableCheckpoint,
} from './file-transfer-checkpoint.helper';
import {
  FileCustodyState as S,
  decidePurge,
  isServable,
  resumeFrom,
  transitionFile,
} from './file-custody-state';
import { REVOCATION_BOUNDARY_STATEMENT } from './file-exposure-boundary.policy';
import {
  assertNoAuthorityBearingUrl,
  selectServerObjectPath,
} from '../../storage/storage-transfer.helper';
import { StorageTransferErrorCode } from '../../storage/storage-transfer.errors';

type ActorKind =
  'AUTHORIZED' | 'FORBIDDEN' | 'REVOKED' | 'SIBLING_SCHOOL' | 'CROSS_TENANT';
interface Actor {
  kind: ActorKind;
  principalId: string;
  tenantId: string;
  schoolId: string;
}

function buildActors(): Record<ActorKind, Actor> {
  return {
    AUTHORIZED: {
      kind: 'AUTHORIZED',
      principalId: 'p-auth',
      tenantId: 'tenant-a',
      schoolId: 'school-1',
    },
    FORBIDDEN: {
      kind: 'FORBIDDEN',
      principalId: 'p-forbidden',
      tenantId: 'tenant-a',
      schoolId: 'school-1',
    },
    REVOKED: {
      kind: 'REVOKED',
      principalId: 'p-revoked',
      tenantId: 'tenant-a',
      schoolId: 'school-1',
    },
    SIBLING_SCHOOL: {
      kind: 'SIBLING_SCHOOL',
      principalId: 'p-sibling',
      tenantId: 'tenant-a',
      schoolId: 'school-2',
    },
    CROSS_TENANT: {
      kind: 'CROSS_TENANT',
      principalId: 'p-cross',
      tenantId: 'tenant-b',
      schoolId: 'school-1',
    },
  };
}

const PURPOSE = 'ASSIGNMENT_READ';
const OBJECT = 'obj-1';
const decl = { profileId: 'profile-26', maxBytes: 64, maxMillis: 30_000 };

/** Authoritative store shared by both instances: principal -> current authority. */
function buildStore(actors: Record<ActorKind, Actor>) {
  const grants = new Map<string, FileAuthorityBinding>();
  grants.set(actors.AUTHORIZED.principalId, {
    principalId: actors.AUTHORIZED.principalId,
    relationshipId: 'rel-class-7',
    tenantId: 'tenant-a',
    schoolId: 'school-1',
    purpose: PURPOSE,
    objectKey: OBJECT,
    objectVersion: 'v1',
    profileGeneration: 1,
  });
  grants.set(actors.REVOKED.principalId, {
    ...grants.get(actors.AUTHORIZED.principalId)!,
    principalId: actors.REVOKED.principalId,
    relationshipId: 'rel-old',
  });
  return grants;
}

function instance(
  store: Map<string, FileAuthorityBinding>,
): CurrentFileAuthorityResolver {
  return async (b) => {
    const g = store.get(b.principalId);
    return g && g.objectKey === b.objectKey ? { ...g } : null;
  };
}

function bindingFor(
  actor: Actor,
  relationshipId = 'rel-class-7',
): FileAuthorityBinding {
  return {
    principalId: actor.principalId,
    relationshipId,
    tenantId: actor.tenantId,
    schoolId: actor.schoolId,
    purpose: PURPOSE,
    objectKey: OBJECT,
    objectVersion: 'v1',
    profileGeneration: 1,
  };
}

function capability(b: FileAuthorityBinding): DirectBearerCapability {
  return {
    kind: 'DIRECT_BEARER',
    binding: b,
    issuedAt: new Date('2026-11-12T10:00:00Z'),
    expiresAt: new Date('2026-11-12T10:05:00Z'),
    providerInvalidation: 'UNSUPPORTED',
  };
}

describe('US-26.6 file transfer custody', () => {
  let actors: Record<ActorKind, Actor>;
  let store: Map<string, FileAuthorityBinding>;
  let instanceA: CurrentFileAuthorityResolver;
  let instanceB: CurrentFileAuthorityResolver;

  beforeEach(() => {
    actors = buildActors();
    store = buildStore(actors);
    instanceA = instance(store);
    instanceB = instance(store);
    store.delete(actors.REVOKED.principalId); // revoked before the scenario
  });

  it('BP-FILE-REVOCATION-BOUNDARY-AC-001: revoke before issue, after issue/before fetch, before first byte, between boundaries', async () => {
    const auth = bindingFor(actors.AUTHORIZED);

    // Before issue: a revoked actor is denied a capability on either instance.
    for (const inst of [instanceA, instanceB]) {
      expect(
        await decideDirectCapabilityRenewal(
          capability(bindingFor(actors.REVOKED, 'rel-old')),
          inst,
        ),
      ).toEqual({
        ok: false,
        reason: 'REVOKED',
      });
    }

    // After direct-capability issue, before fetch: revocation denies renewal;
    // the issued link is honoured until expiry, as declared.
    const cap = capability(auth);
    store.delete(actors.AUTHORIZED.principalId);
    expect(await decideDirectCapabilityRenewal(cap, instanceB)).toEqual({
      ok: false,
      reason: 'REVOKED',
    });
    expect(
      directCapabilityHonouredByProvider(
        cap,
        new Date('2026-11-12T10:01:00Z'),
        false,
      ),
    ).toBe(true);
    expect(directCapabilityHonouredByProvider(cap, cap.expiresAt, false)).toBe(
      false,
    );
    expect(directCapabilityRevocationEffect(cap)).toMatchObject({
      continuousRecheck: false,
      bytesRecalled: false,
    });

    // Before the proxy's first byte.
    const preFirst = new FileProxyRevalidationGate(auth, decl, instanceA);
    expect(await preFirst.beforeFirstByte()).toMatchObject({
      proceed: false,
      boundary: 'FIRST_BYTE',
      deliveredBytes: 0,
    });

    // Between boundaries: authority restored, stream starts on A, revoked, B's
    // store view stops it at the next boundary with bounded exposure.
    store.set(actors.AUTHORIZED.principalId, { ...auth });
    const gate = new FileProxyRevalidationGate(auth, decl, instanceB);
    expect((await gate.beforeFirstByte()).proceed).toBe(true);
    expect((await gate.beforeChunk(64)).proceed).toBe(true);
    gate.recordDelivered(64);
    store.delete(actors.AUTHORIZED.principalId);
    const stop = await gate.beforeChunk(1);
    expect(stop).toMatchObject({
      proceed: false,
      boundary: 'CHUNK',
      reason: 'REVOKED',
      recallable: false,
    });
    if (!stop.proceed) {
      expect(stop.deliveredBytes).toBeLessThanOrEqual(decl.maxBytes);
      expect(stop.auditStatement).toBe(REVOCATION_BOUNDARY_STATEMENT.audit);
    }
    expect(REVOCATION_BOUNDARY_STATEMENT.claimsImmediateRevocation).toBe(false);
    expect(FILE_ROUTE_REVOCATION_CLAIMS.claimsRecall).toBe(false);
  });

  it('BP-BLUEPRINT-0010-R01/R02-AC-001: changed object/purpose/scope or Storage listing is denied; proxy stops at next boundary', async () => {
    const auth = bindingFor(actors.AUTHORIZED);
    const binding: TransferBinding = {
      authority: auth,
      operation: 'DOWNLOAD',
      expectedBytes: 128,
    };
    const cp = {
      reservationRef: 'read_decision_01',
      acknowledgedOffset: 0,
      totalBytes: 128,
    };
    const base: TransferRequest = {
      principalId: auth.principalId,
      tenantId: 'tenant-a',
      schoolId: 'school-1',
      purpose: PURPOSE,
      objectKey: OBJECT,
      operation: 'DOWNLOAD',
      offset: 0,
      length: 64,
    };
    expect(checkTransferRequest(binding, cp, base)).toEqual([]);
    expect(
      checkTransferRequest(binding, cp, { ...base, objectKey: 'obj-2' }),
    ).toContain('OBJECT_SWAPPED');
    expect(
      checkTransferRequest(binding, cp, { ...base, purpose: 'EXPORT' }),
    ).toContain('PURPOSE_CHANGED');
    expect(
      checkTransferRequest(binding, cp, { ...base, schoolId: 'school-2' }),
    ).toContain('SCOPE_SWAPPED');
    expect(
      checkTransferRequest(binding, cp, { ...base, operation: 'LIST' }),
    ).toContain('OPERATION_NOT_BOUND');

    const gate = new FileProxyRevalidationGate(auth, decl, instanceA);
    await gate.beforeFirstByte();
    store.set(auth.principalId, { ...auth, purpose: 'EXPORT' });
    expect(await gate.beforeRequest('RANGE')).toMatchObject({
      proceed: false,
      dimensions: ['PURPOSE'],
      recallable: false,
    });
  });

  it('BP-BLUEPRINT-0097-R02-AC-001: revoke after issue or provider initiation denies renewal and new work, keeps reconciliation', async () => {
    const auth = bindingFor(actors.AUTHORIZED);
    store.delete(auth.principalId);
    expect(directCapabilityRevocationEffect(capability(auth))).toMatchObject({
      renewal: 'DENIED',
      newWork: 'DENIED',
    });
    const outcome = decideTransferAnomaly('INTERRUPTED', {
      reservationRef: 'resv_initiated',
      acknowledgedOffset: 32,
      totalBytes: 128,
    });
    // The non-authorizing reference survives so prior effects can be reconciled.
    expect(outcome.persist).toEqual({
      reservationRef: 'resv_initiated',
      acknowledgedOffset: 32,
      totalBytes: 128,
    });
    expect(outcome.accessWidened).toBe(false);
    const binding: TransferBinding = {
      authority: auth,
      operation: 'UPLOAD',
      expectedBytes: 128,
    };
    expect(
      await decideCapabilityReacquisition(
        binding,
        outcome.persist!,
        'resv_initiated',
        32,
        instanceB,
      ),
    ).toEqual({
      reacquire: false,
      reason: 'REVOKED',
    });
  });

  it('BP-BLUEPRINT-0427-AC-001: a leaked/replayed capability follows the declared expiry; held or withdrawn objects are not servable', async () => {
    const cap = capability(bindingFor(actors.AUTHORIZED));
    const outcome = decideTransferAnomaly('CAPABILITY_REPLAYED', {
      reservationRef: 'resv_leaked_01',
      acknowledgedOffset: 0,
      totalBytes: 10,
    });
    expect(outcome).toMatchObject({
      accessWidened: false,
      refuseRequest: true,
      discardCapability: true,
    });
    expect(
      directCapabilityHonouredByProvider(
        cap,
        new Date('2026-11-12T10:06:00Z'),
        false,
      ),
    ).toBe(false);
    for (const state of [
      S.RESERVED,
      S.CONFIRMED,
      S.QUARANTINED,
      S.REJECTED,
      S.CLEANUP,
      S.PURGED,
    ]) {
      expect(isServable(state)).toBe(false);
    }
    // A public bucket URL is itself bearer access and cannot be retained.
    expect(() =>
      assertNoAuthorityBearingUrl(
        { url: 'https://x.supabase.co/storage/v1/object/public/b/k' },
        'BUSINESS_METADATA',
      ),
    ).toThrow();
  });

  it('BP-FILE-TRANSFER-AC-001: object/caller/scope swap by each non-authorized actor never widens access', async () => {
    const auth = bindingFor(actors.AUTHORIZED);
    const binding: TransferBinding = {
      authority: auth,
      operation: 'UPLOAD',
      expectedBytes: 128,
    };
    const cp = {
      reservationRef: 'resv_upload_01',
      acknowledgedOffset: 0,
      totalBytes: 128,
    };
    for (const kind of [
      'FORBIDDEN',
      'REVOKED',
      'SIBLING_SCHOOL',
      'CROSS_TENANT',
    ] as const) {
      const a = actors[kind];
      const anomalies = checkTransferRequest(binding, cp, {
        principalId: a.principalId,
        tenantId: a.tenantId,
        schoolId: a.schoolId,
        purpose: PURPOSE,
        objectKey: OBJECT,
        operation: 'UPLOAD',
        offset: 0,
        length: 64,
      });
      expect(anomalies).toContain('CALLER_SWAPPED');
      for (const anomaly of anomalies) {
        const o = decideTransferAnomaly(anomaly, cp);
        expect(o).toMatchObject({
          accessWidened: false,
          confirmationImplied: false,
          next: 'DENY',
        });
      }
    }
    // Interruption + process restart: a fresh instance reacquires only under current authority.
    const persisted = toPersistableCheckpoint({
      ...cp,
      acknowledgedOffset: 64,
      url: 'https://h/k?token=t',
    } as never);
    expect(persisted.ok).toBe(true);
    if (!persisted.ok) return;
    expect(Object.keys(persisted.checkpoint)).not.toContain('url');
    expect(
      await decideCapabilityReacquisition(
        binding,
        persisted.checkpoint,
        'resv_upload_01',
        64,
        instanceB,
      ),
    ).toMatchObject({
      reacquire: true,
      resumeOffset: 64,
    });
    expect(
      decideTransferAnomaly('PROVIDER_OBJECT_LOST', persisted.checkpoint)
        .persist?.acknowledgedOffset,
    ).toBe(0);
  });

  it('BP-BLUEPRINT-0327-R02-AC-001: the client cannot choose a path; bytes confirm only to quarantine', () => {
    let code: unknown;
    try {
      selectServerObjectPath(
        { objectPath: 'tenant-a/assignment/2026/u.pdf' },
        'tenant-b/assignment/2026/u.pdf',
      );
    } catch (e) {
      code = (e as { code: unknown }).code;
    }
    expect(code).toBe(StorageTransferErrorCode.CLIENT_PATH_REFUSED);
    expect(transitionFile(S.RESERVED, 'BYTES_CONFIRMED')).toEqual({
      ok: true,
      state: S.CONFIRMED,
    });
    expect(transitionFile(S.CONFIRMED, 'ENTER_QUARANTINE')).toEqual({
      ok: true,
      state: S.QUARANTINED,
    });
    expect(transitionFile(S.QUARANTINED, 'SCAN_FAILED')).toEqual({
      ok: true,
      state: S.REJECTED,
    });
    expect(isServable(S.REJECTED)).toBe(false);
    expect(transitionFile(S.USABLE, 'ATTACHMENT_AUTHORIZED')).toEqual({
      ok: true,
      state: S.ATTACHED,
    });
  });

  it('BP-BLUEPRINT-0328-R01-AC-001: a single PUT success does not imply resumability', () => {
    expect(
      resumeFrom(
        {
          reservationRef: 'resv_put_0001',
          acknowledgedOffset: 128,
          totalBytes: 128,
        },
        null,
      ),
    ).toEqual({
      resumable: false,
      offset: 0,
    });
  });

  it('BP-BLUEPRINT-0398-AC-001: a provider URL may be used transiently but never retained', () => {
    const transient =
      'https://x.supabase.co/storage/v1/object/upload/sign/b/k?token=t';
    expect(transient.length).toBeGreaterThan(0); // the transfer itself may use it
    for (const ctx of [
      'BUSINESS_METADATA',
      'CLIENT_QUEUE',
      'LOG',
      'EXPORT',
      'AUDIT',
    ] as const) {
      expect(() =>
        assertNoAuthorityBearingUrl({ note: `uploaded via ${transient}` }, ctx),
      ).toThrow();
    }
  });

  it('BP-BLUEPRINT-0480-R02-AC-001: shortcuts refused; cleanup and purge reconcile the exact object', () => {
    expect(transitionFile(S.RESERVED, 'SCAN_PASSED').ok).toBe(false);
    expect(transitionFile(S.QUARANTINED, 'ATTACHMENT_AUTHORIZED').ok).toBe(
      false,
    );
    expect(transitionFile(S.RESERVED, 'RESERVATION_ABANDONED')).toEqual({
      ok: true,
      state: S.CLEANUP,
    });
    expect(transitionFile(S.REJECTED, 'BEGIN_CLEANUP')).toEqual({
      ok: true,
      state: S.CLEANUP,
    });
    const ctx = {
      state: S.CLEANUP,
      activeReferenceCount: 0,
      legalHold: false,
      expectedObjectKey: 'k',
      expectedObjectVersion: 'v1',
      currentObjectKey: 'k',
      currentObjectVersion: 'v1',
    };
    expect(decidePurge(ctx)).toEqual({ purge: true });
    expect(decidePurge({ ...ctx, legalHold: true })).toEqual({
      purge: false,
      reason: 'LEGAL_HOLD',
    });
    expect(decidePurge({ ...ctx, activeReferenceCount: 1 })).toEqual({
      purge: false,
      reason: 'ACTIVE_REFERENCES',
    });
    expect(decidePurge({ ...ctx, currentObjectVersion: 'v2' })).toEqual({
      purge: false,
      reason: 'OBJECT_CHANGED',
    });
  });
});
