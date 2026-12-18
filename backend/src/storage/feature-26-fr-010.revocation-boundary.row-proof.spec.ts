/**
 * Feature 26 row proof — BP-FILE-REVOCATION-BOUNDARY-001 FR-010.
 *
 * The row makes two different promises and this spec pins both against the
 * production helpers:
 * - a direct bearer capability is bounded by expiry (and supported provider
 *   invalidation) and is NEVER rechecked against BrightPath after issuance;
 * - the NestJS-controlled proxy revalidates principal, relationship, scope,
 *   purpose, object and profile generation before the first byte and at every
 *   profile-bounded request, range or chunk boundary, and stops BEFORE the
 *   next boundary while never claiming recall of delivered bytes.
 *
 * Each test fails if its guard is removed; the mutation receipt for the chunk
 * boundary lives in the task report.
 */
import {
  FileAuthorityBinding,
  FILE_ROUTE_REVOCATION_CLAIMS,
  FileProxyRevalidationGate,
  decideDirectCapabilityRenewal,
  directCapabilityHonouredByProvider,
  directCapabilityRevocationEffect,
} from '../common/custody/file-proxy-revalidation.policy';
import { FileCustodyState } from '../common/custody/file-custody-state';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FileProxyProfile,
  FileProxyProfileSource,
  ProxySink,
  serveFileThroughProxy,
} from '../files/files-proxy-stream.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
const TEACHER = '33333333-3333-4333-8333-333333333333';
const FILE_ID = '44444444-4444-4444-8444-444444444444';
const BYTES = Buffer.from('0123456789');
const BOUND: FileAuthorityBinding = Object.freeze({
  principalId: TEACHER,
  relationshipId: `staff:${SCHOOL}`,
  tenantId: TENANT,
  schoolId: SCHOOL,
  purpose: 'FILE_CONTENT_READ',
  objectKey: `${TENANT}/document/2026/obj.pdf`,
  objectVersion: '2026-11-01T00:00:00.000Z:10',
  profileGeneration: 7,
});
const DECLARATION = {
  profileId: 'test-profile',
  maxBytes: 4,
  maxMillis: 60_000,
};

type RoleRow = { role: string; organization_id: string | null };
const STAFF: RoleRow[] = [{ role: 'teacher', organization_id: SCHOOL }];

function record(state: string | null = FileCustodyState.USABLE) {
  return {
    id: FILE_ID,
    path: BOUND.objectKey,
    file_name: 'report card.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(BYTES.length),
    organization_id: SCHOOL,
    custody_state: state,
    uploaded_by: null,
    entity_type: null,
    entity_id: null,
    created_at: new Date('2026-11-01T00:00:00Z'),
  };
}

function profiles(list: FileProxyProfile[]): FileProxyProfileSource {
  let i = 0;
  return { current: async () => list[Math.min(i++, list.length - 1)] };
}

const PROFILE: FileProxyProfile = {
  declaration: DECLARATION,
  generation: BOUND.profileGeneration,
};

function harness(rolesByCall: RoleRow[][] = [STAFF]) {
  let call = 0;
  const findMany = jest.fn(
    async () => rolesByCall[Math.min(call++, rolesByCall.length - 1)],
  );
  const findFirst = jest.fn(async () => record());
  const prisma = {
    user_roles: { findMany },
    file_records: { findFirst },
  } as never;
  const written: Buffer[] = [];
  const headers: Record<string, string> = {};
  const sink: ProxySink & {
    statusCode?: number;
    aborted: boolean;
    ended: boolean;
  } = {
    aborted: false,
    ended: false,
    status(code) {
      this.statusCode = code;
    },
    setHeader(name, value) {
      headers[name] = value;
    },
    write: async (chunk) => {
      written.push(Buffer.from(chunk));
    },
    end() {
      this.ended = true;
    },
    abort() {
      this.aborted = true;
    },
  };
  const fetchObject = jest.fn(async () => BYTES);
  return { prisma, findMany, sink, written, headers, fetchObject };
}

const caller = { tenantId: TENANT, userId: TEACHER };

describe('feature 26 BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN (proxy proven only under an injected test profile; no approved release profile declares the per-boundary exposure, so the live GET /files/:id/content route stays disabled): the proxy revalidates every bound dimension and stops before the next boundary', () => {
  it('feature 26 BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN (proxy proven only under an injected test profile; no approved release profile declares the per-boundary exposure, so the live GET /files/:id/content route stays disabled): rechecks principal, relationship, scope, purpose, object and profile generation before the first byte and stops on any single change', async () => {
    const changes: Array<[keyof FileAuthorityBinding, unknown, string]> = [
      ['principalId', 'another-principal', 'PRINCIPAL'],
      ['relationshipId', 'guardian:student-2', 'RELATIONSHIP'],
      ['tenantId', '22222222-2222-4222-8222-222222222222', 'SCOPE'],
      ['schoolId', 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2', 'SCOPE'],
      ['purpose', 'EXPORT', 'PURPOSE'],
      ['objectKey', `${TENANT}/document/2026/other.pdf`, 'OBJECT'],
      ['objectVersion', 'other-version', 'OBJECT'],
      ['profileGeneration', 8, 'PROFILE_GENERATION'],
    ];
    for (const [field, value, dimension] of changes) {
      const gate = new FileProxyRevalidationGate(
        BOUND,
        DECLARATION,
        async () => ({
          ...BOUND,
          [field]: value,
        }),
      );
      await expect(gate.beforeFirstByte()).resolves.toMatchObject({
        proceed: false,
        boundary: 'FIRST_BYTE',
        reason: 'MISMATCH',
        dimensions: [dimension],
        deliveredBytes: 0,
        recallable: false,
      });
    }
    await expect(
      new FileProxyRevalidationGate(
        BOUND,
        DECLARATION,
        async () => null,
      ).beforeFirstByte(),
    ).resolves.toMatchObject({ proceed: false, reason: 'REVOKED' });
    await expect(
      new FileProxyRevalidationGate(BOUND, DECLARATION, async () => {
        throw new Error('authority store unavailable');
      }).beforeFirstByte(),
    ).resolves.toMatchObject({
      proceed: false,
      reason: 'AUTHORITY_UNAVAILABLE',
    });
  });

  it('feature 26 BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN (proxy proven only under an injected test profile; no approved release profile declares the per-boundary exposure, so the live GET /files/:id/content route stays disabled): refuses a revoked caller before the first byte and never asks the provider for the object', async () => {
    const h = harness([[], []]);
    await expect(
      serveFileThroughProxy(
        {
          prisma: h.prisma,
          profiles: profiles([PROFILE]),
          fetchObject: h.fetchObject,
        },
        caller,
        FILE_ID,
        undefined,
        h.sink,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
    expect(h.fetchObject).not.toHaveBeenCalled();
    expect(h.written).toHaveLength(0);
    expect(h.sink.ended).toBe(false);
  });

  it('feature 26 BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN (proxy proven only under an injected test profile; no approved release profile declares the per-boundary exposure, so the live GET /files/:id/content route stays disabled): treats a range request as its own boundary and aborts before any byte when authority is revoked between the first byte and the range', async () => {
    const h = harness([STAFF, STAFF, []]);
    const outcome = await serveFileThroughProxy(
      {
        prisma: h.prisma,
        profiles: profiles([PROFILE]),
        fetchObject: h.fetchObject,
      },
      caller,
      FILE_ID,
      'bytes=2-5',
      h.sink,
    ).catch((err) => err);
    expect(outcome).toMatchObject({
      code: ErrorCode.STORAGE_PROXY_BOUNDARY_DENIED,
    });
    expect(outcome.getStatus()).toBe(403);
    expect(h.written).toHaveLength(0);
    expect(h.sink.statusCode).toBeUndefined();
    expect(h.sink.ended).toBe(false);
    expect(h.sink.aborted).toBe(false);
  });

  it('feature 26 BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN (proxy proven only under an injected test profile; no approved release profile declares the per-boundary exposure, so the live GET /files/:id/content route stays disabled): stops a stream before the next chunk boundary on revocation, aborts the response and never claims recall of delivered bytes', async () => {
    const h = harness([STAFF, STAFF, []]);
    const outcome = await serveFileThroughProxy(
      {
        prisma: h.prisma,
        profiles: profiles([PROFILE]),
        fetchObject: h.fetchObject,
      },
      caller,
      FILE_ID,
      undefined,
      h.sink,
    );
    expect(outcome.completed).toBe(false);
    expect(outcome.deliveredBytes).toBe(4);
    expect(outcome.stop).toMatchObject({
      boundary: 'CHUNK',
      reason: 'REVOKED',
      dimensions: [],
      deliveredBytes: 4,
      recallable: false,
    });
    expect(outcome.stop?.auditStatement).toContain('not recalled');
    expect(Buffer.concat(h.written).toString()).toBe('0123');
    expect(h.sink.statusCode).toBe(200);
    expect(h.sink.aborted).toBe(true);
    expect(h.sink.ended).toBe(false);
  });

  it('feature 26 BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN (proxy proven only under an injected test profile; no approved release profile declares the per-boundary exposure, so the live GET /files/:id/content route stays disabled): stops at the next chunk boundary when the release-profile generation changes, and a stopped stream never resumes', async () => {
    const h = harness();
    const outcome = await serveFileThroughProxy(
      {
        prisma: h.prisma,
        profiles: profiles([
          PROFILE,
          PROFILE,
          PROFILE,
          { ...PROFILE, generation: 8 },
        ]),
        fetchObject: h.fetchObject,
      },
      caller,
      FILE_ID,
      undefined,
      h.sink,
    );
    expect(outcome.completed).toBe(false);
    expect(outcome.deliveredBytes).toBe(4);
    expect(outcome.stop).toMatchObject({
      boundary: 'CHUNK',
      reason: 'MISMATCH',
      dimensions: ['PROFILE_GENERATION'],
      recallable: false,
    });
    expect(h.sink.aborted).toBe(true);
    let current: FileAuthorityBinding | null = BOUND;
    const stopped = new FileProxyRevalidationGate(
      BOUND,
      DECLARATION,
      async () => current,
    );
    await stopped.beforeFirstByte();
    stopped.recordDelivered(4);
    current = null;
    expect(await stopped.beforeChunk(1)).toMatchObject({
      proceed: false,
      reason: 'REVOKED',
    });
    current = BOUND;
    expect(await stopped.beforeChunk(1)).toMatchObject({
      proceed: false,
      reason: 'ALREADY_STOPPED',
    });
  });

  it('feature 26 BP-FILE-REVOCATION-BOUNDARY-001 FR-010 NOT_PROVEN (proxy proven only under an injected test profile; no approved release profile declares the per-boundary exposure, so the live GET /files/:id/content route stays disabled): bounds a direct bearer capability by expiry and supported provider invalidation, never rechecks it and never claims recall', async () => {
    const capability = {
      kind: 'DIRECT_BEARER' as const,
      binding: BOUND,
      issuedAt: new Date('2026-11-12T10:00:00Z'),
      expiresAt: new Date('2026-11-12T10:05:00Z'),
      providerInvalidation: 'UNSUPPORTED' as const,
    };
    expect(directCapabilityRevocationEffect(capability)).toMatchObject({
      renewal: 'DENIED',
      newWork: 'DENIED',
      continuousRecheck: false,
      fetchableUntil: 'EXPIRY',
      requestProviderInvalidation: false,
      bytesRecalled: false,
    });
    const during = new Date('2026-11-12T10:02:00Z');
    expect(directCapabilityHonouredByProvider(capability, during, true)).toBe(
      true,
    );
    expect(
      directCapabilityHonouredByProvider(
        capability,
        new Date('2026-11-12T10:05:00Z'),
        false,
      ),
    ).toBe(false);
    expect(
      directCapabilityHonouredByProvider(
        { ...capability, providerInvalidation: 'SUPPORTED' },
        during,
        true,
      ),
    ).toBe(false);
    expect(
      directCapabilityHonouredByProvider(
        { ...capability, providerInvalidation: 'SUPPORTED' },
        during,
        false,
      ),
    ).toBe(true);
    expect(
      await decideDirectCapabilityRenewal(capability, async () => null),
    ).toEqual({
      ok: false,
      reason: 'REVOKED',
    });
    expect(
      await decideDirectCapabilityRenewal(capability, async () => ({
        ...BOUND,
        relationshipId: 'revoked',
      })),
    ).toEqual({ ok: false, reason: 'MISMATCH', dimensions: ['RELATIONSHIP'] });
    expect(FILE_ROUTE_REVOCATION_CLAIMS.claimsContinuousRecheckForDirect).toBe(
      false,
    );
    expect(FILE_ROUTE_REVOCATION_CLAIMS.claimsRecall).toBe(false);
  });
});
