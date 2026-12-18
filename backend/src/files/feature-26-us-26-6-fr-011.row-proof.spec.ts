/**
 * Feature 26 row proofs — FR-011 (BP-FILE-REVOCATION-BOUNDARY-001) and
 * US-26.6 (BP-FILE-TRANSFER-001), driven through the production proxy stream
 * (`serveFileThroughProxy`), the live content route admission and the
 * transfer-checkpoint helper.
 *
 * The fixture is an in-memory authoritative store that evaluates the real
 * Prisma `where` predicates the helper emits (tenant_id, id, deleted_at and
 * the school-scope AND/OR), over two tenants and two sibling schools with
 * separately constructed authorized, revoked, sibling-school and cross-tenant
 * actors. Revocation is the deletion of a role row, not a stubbed boolean.
 */
import { Logger } from '@nestjs/common';
import { FileCustodyState } from '../common/custody/file-custody-state';
import { REVOCATION_BOUNDARY_STATEMENT } from '../common/custody/file-exposure-boundary.policy';
import {
  DirectBearerCapability,
  FileAuthorityBinding,
  decideDirectCapabilityRenewal,
  directCapabilityHonouredByProvider,
} from '../common/custody/file-proxy-revalidation.policy';
import {
  TransferBinding,
  decideCapabilityReacquisition,
  decideTransferAnomaly,
  toPersistableCheckpoint,
} from '../common/custody/file-transfer-checkpoint.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { FileLifecycleReadController } from './file-lifecycle-read.controller';
import {
  FileProxyProfile,
  FileProxyProfileSource,
  ProxySink,
  disabledFileProxyProfileSource,
  resolveCurrentFileReadAuthority,
  serveFileThroughProxy,
} from './files-proxy-stream.helper';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
const SCHOOL_1 = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
const SCHOOL_2 = 'b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2';
const TEACHER = '33333333-3333-4333-8333-333333333333';
const SIBLING_TEACHER = '55555555-5555-4555-8555-555555555555';
const CROSS_TENANT_TEACHER = '66666666-6666-4666-8666-666666666666';
const FILE_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_FILE_ID = '77777777-7777-4777-8777-777777777777';
const BYTES = Buffer.from('0123456789');

type RoleRow = {
  user_id: string;
  tenant_id: string;
  role: string;
  organization_id: string | null;
};
type FileRow = {
  id: string;
  tenant_id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: bigint;
  organization_id: string | null;
  custody_state: string;
  uploaded_by: string | null;
  entity_type: string | null;
  entity_id: string | null;
  created_at: Date;
  deleted_at: Date | null;
};
type Where = Record<string, unknown> & {
  AND?: Array<{ OR: Array<Record<string, unknown>> }>;
};

function fileRow(id: string, tenantId: string, schoolId: string): FileRow {
  return {
    id,
    tenant_id: tenantId,
    path: `${tenantId}/document/2026/${id}.pdf`,
    file_name: 'report card.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(BYTES.length),
    organization_id: schoolId,
    custody_state: FileCustodyState.USABLE,
    uploaded_by: null,
    entity_type: null,
    entity_id: null,
    created_at: new Date('2026-11-01T00:00:00Z'),
    deleted_at: null,
  };
}

function matchesScope(row: FileRow, where: Where): boolean {
  return (where.AND ?? []).every(({ OR }) =>
    OR.some((clause) => {
      const value = clause.organization_id as { in: string[] } | null;
      return value === null
        ? row.organization_id === null
        : value.in.includes(row.organization_id as string);
    }),
  );
}

/** Two tenants, two sibling schools; evaluates the emitted predicates. */
function store() {
  const roles: RoleRow[] = [
    {
      user_id: TEACHER,
      tenant_id: TENANT_A,
      role: 'teacher',
      organization_id: SCHOOL_1,
    },
    {
      user_id: SIBLING_TEACHER,
      tenant_id: TENANT_A,
      role: 'teacher',
      organization_id: SCHOOL_2,
    },
    {
      user_id: CROSS_TENANT_TEACHER,
      tenant_id: TENANT_B,
      role: 'teacher',
      organization_id: SCHOOL_1,
    },
  ];
  const files: FileRow[] = [
    fileRow(FILE_ID, TENANT_A, SCHOOL_1),
    fileRow(OTHER_FILE_ID, TENANT_B, SCHOOL_1),
  ];
  const fileWheres: Where[] = [];
  const prisma = {
    user_roles: {
      findMany: jest.fn(
        async ({ where }: { where: { user_id: string; tenant_id: string } }) =>
          roles
            .filter(
              (r) =>
                r.user_id === where.user_id && r.tenant_id === where.tenant_id,
            )
            .map(({ role, organization_id }) => ({ role, organization_id })),
      ),
    },
    file_records: {
      findFirst: jest.fn(async ({ where }: { where: Where }) => {
        fileWheres.push(where);
        const row = files.find(
          (f) =>
            f.id === where.id &&
            f.tenant_id === where.tenant_id &&
            f.deleted_at === where.deleted_at &&
            matchesScope(f, where),
        );
        if (!row) return null;
        const { tenant_id: _t, deleted_at: _d, ...selected } = row;
        return selected;
      }),
    },
  };
  return { roles, files, fileWheres, prisma: prisma as never, raw: prisma };
}

function sink() {
  const written: Buffer[] = [];
  const s: ProxySink & {
    aborted: boolean;
    ended: boolean;
    statusCode?: number;
  } = {
    aborted: false,
    ended: false,
    status(code) {
      this.statusCode = code;
    },
    setHeader: () => undefined,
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
  return { s, written };
}

function fixedProfile(
  maxBytes: number,
  generation = 3,
): FileProxyProfileSource {
  const profile: FileProxyProfile = {
    declaration: {
      profileId: 'row-proof-profile',
      maxBytes,
      maxMillis: 60_000,
    },
    generation,
  };
  return { current: async () => profile };
}

const teacher = { tenantId: TENANT_A, userId: TEACHER };

describe('feature 26 FR-011 / US-26.6 NOT_PROVEN (see the inner titles: FR-011 has no approved boundary declaration; US-26.6 lacks Storage-listing, two-instance and audit/UI/incident evidence) row proofs through the production proxy', () => {
  it('BP-FILE-REVOCATION-BOUNDARY-001 FR-011 NOT_PROVEN (no approved release profile declares the per-boundary exposure, and the product-copy, audit, rights and incident statements are not asserted; see feature-26-us-26-6-fr-011.row-proof.spec.ts): the proxy refuses to stream without a valid declared boundary, bounds each revalidation interval by the declared bytes and records the cutoff without claiming recall', async () => {
    // 1. No declaration, or a malformed one, means no byte is read at all.
    const invalid: Array<FileProxyProfileSource> = [
      disabledFileProxyProfileSource,
      {
        current: async () => ({
          declaration: { profileId: '', maxBytes: 4, maxMillis: 1000 },
          generation: 1,
        }),
      },
      {
        current: async () => ({
          declaration: { profileId: 'p', maxBytes: 0, maxMillis: 1000 },
          generation: 1,
        }),
      },
      {
        current: async () => ({
          declaration: { profileId: 'p', maxBytes: 4, maxMillis: 1.5 },
          generation: 1,
        }),
      },
    ];
    for (const profiles of invalid) {
      const st = store();
      const fetchObject = jest.fn(async () => BYTES);
      const { s, written } = sink();
      await expect(
        serveFileThroughProxy(
          { prisma: st.prisma, profiles, fetchObject },
          teacher,
          FILE_ID,
          undefined,
          s,
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.STORAGE_PROXY_PROFILE_UNAVAILABLE,
      });
      expect(fetchObject).not.toHaveBeenCalled();
      expect(st.raw.file_records.findFirst).not.toHaveBeenCalled();
      expect(written).toHaveLength(0);
    }

    // 2. A complete stream never sends more than the declared bytes between
    //    two successful revalidations of current authority.
    const st = store();
    const { s, written } = sink();
    const done = await serveFileThroughProxy(
      {
        prisma: st.prisma,
        profiles: fixedProfile(3),
        fetchObject: async () => BYTES,
      },
      teacher,
      FILE_ID,
      undefined,
      s,
    );
    expect(done).toEqual({ completed: true, deliveredBytes: 10 });
    expect(written.map((c) => c.length)).toEqual([3, 3, 3, 1]);
    // initial decision + first-byte revalidation (covers chunk 1) + one
    // revalidation at every later chunk boundary
    expect(st.raw.file_records.findFirst).toHaveBeenCalledTimes(
      2 + (written.length - 1),
    );

    // 3. Revocation after the first boundary: exactly one declared boundary
    //    of bytes left, the stop is non-recallable and the cutoff record says so.
    const revoked = store();
    const cut = sink();
    const warn = jest.fn();
    const fetchObject = jest.fn(async () => BYTES);
    const deps = {
      prisma: revoked.prisma,
      profiles: fixedProfile(3),
      fetchObject,
      logger: { warn } as Pick<Logger, 'warn'>,
    };
    const realWrite = cut.s.write;
    cut.s.write = async (chunk) => {
      await realWrite(chunk);
      revoked.roles.splice(0, revoked.roles.length); // every role row removed
    };
    const outcome = await serveFileThroughProxy(
      deps,
      teacher,
      FILE_ID,
      undefined,
      cut.s,
    );
    expect(outcome.completed).toBe(false);
    expect(outcome.deliveredBytes).toBe(3);
    expect(Buffer.concat(cut.written).toString()).toBe('012');
    expect(outcome.stop).toMatchObject({
      boundary: 'CHUNK',
      reason: 'REVOKED',
      deliveredBytes: 3,
      recallable: false,
      auditStatement: REVOCATION_BOUNDARY_STATEMENT.audit,
    });
    expect(REVOCATION_BOUNDARY_STATEMENT.audit).toContain('were not recalled');
    expect(REVOCATION_BOUNDARY_STATEMENT.claimsImmediateRevocation).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      'proxy_boundary_cutoff boundary=CHUNK reason=REVOKED delivered_bytes=3 recallable=false',
    );
    expect(String(warn.mock.calls[0][0])).not.toContain(TEACHER);
    expect(String(warn.mock.calls[0][0])).not.toContain(FILE_ID);
    expect(cut.s.aborted).toBe(true);
    expect(cut.s.ended).toBe(false);
  });

  it('NOT_PROVEN: BP-FILE-REVOCATION-BOUNDARY-001 FR-011 no approved release profile declares the per-boundary exposure (LB-33 is a provisional target pending staging evidence; PROFILE-R1/R2 unsigned), so the live GET /files/:id/content route stays disabled and reads no byte', async () => {
    const st = store();
    const reader = { readContent: jest.fn(), describe: jest.fn() };
    const controller = new FileLifecycleReadController(
      st.prisma,
      reader as never,
      disabledFileProxyProfileSource,
    );
    const res = { set: jest.fn().mockReturnThis(), send: jest.fn() };
    const req = { user: { tenant_id: TENANT_A, sub: TEACHER } };
    const err = await controller
      .content(FILE_ID, {} as never, req as never, res as never)
      .catch((e: unknown) => e);
    expect(err).toMatchObject({
      code: ErrorCode.STORAGE_PROXY_PROFILE_UNAVAILABLE,
    });
    expect((err as { getStatus(): number }).getStatus()).toBe(503);
    expect(reader.readContent).not.toHaveBeenCalled();
    expect(st.raw.file_records.findFirst).not.toHaveBeenCalled();
    expect(res.send).not.toHaveBeenCalled();
  });

  it('BP-FILE-TRANSFER-001 US-26.6 NOT_PROVEN (Storage listing with an issued byte URL, the two-instance deployment and truthful audit/UI/incident state are not exercised; server-side evidence only, see credit.bp-file-transfer-001.spec.ts): object/caller/scope swaps never widen access, a restart persists only a non-authorizing checkpoint, an expired capability replay is refused and a proxy revoked mid-way stops at its next boundary without claiming recall', async () => {
    const profiles = fixedProfile(4);
    const fetchObject = jest.fn(async () => BYTES);

    // Caller swap: the cross-tenant and the sibling-school actor get nothing,
    // and every file lookup carried the caller's tenant predicate.
    for (const caller of [
      { tenantId: TENANT_B, userId: CROSS_TENANT_TEACHER },
      { tenantId: TENANT_A, userId: SIBLING_TEACHER },
    ]) {
      const st = store();
      const { s, written } = sink();
      await expect(
        serveFileThroughProxy(
          { prisma: st.prisma, profiles, fetchObject },
          caller,
          FILE_ID,
          undefined,
          s,
        ),
      ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
      expect(written).toHaveLength(0);
      expect(st.fileWheres.every((w) => w.tenant_id === caller.tenantId)).toBe(
        true,
      );
    }
    // Object swap: a valid caller naming another tenant's file gets nothing.
    const swapped = store();
    await expect(
      serveFileThroughProxy(
        { prisma: swapped.prisma, profiles, fetchObject },
        teacher,
        OTHER_FILE_ID,
        undefined,
        sink().s,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
    expect(fetchObject).not.toHaveBeenCalled();

    // Scope swap mid-stream: the teacher's role moves to the sibling school.
    const moved = store();
    const mid = sink();
    const write = mid.s.write;
    mid.s.write = async (chunk) => {
      await write(chunk);
      moved.roles[0].organization_id = SCHOOL_2;
    };
    const scopeOutcome = await serveFileThroughProxy(
      { prisma: moved.prisma, profiles, fetchObject },
      teacher,
      FILE_ID,
      undefined,
      mid.s,
    );
    expect(scopeOutcome).toMatchObject({
      completed: false,
      deliveredBytes: 4,
      stop: { boundary: 'CHUNK', reason: 'REVOKED', recallable: false },
    });
    expect(Buffer.concat(mid.written).toString()).toBe('0123');
    expect(mid.s.aborted).toBe(true);

    // Interruption + process restart: only an opaque reference and offsets
    // survive serialisation; authority-bearing fields are dropped or refused.
    const persisted = toPersistableCheckpoint({
      reservationRef: 'resv_0001abcd',
      acknowledgedOffset: 4,
      totalBytes: 10,
      url: 'https://x.supabase.co/storage/v1/object/sign/b/p?token=abc',
      token: 'redacted',
    } as never);
    expect(persisted.ok).toBe(true);
    const restored = JSON.parse(
      JSON.stringify(persisted.ok && persisted.checkpoint),
    );
    expect(restored).toEqual({
      reservationRef: 'resv_0001abcd',
      acknowledgedOffset: 4,
      totalBytes: 10,
    });
    expect(
      toPersistableCheckpoint({
        reservationRef: 'https://x.supabase.co/storage/v1/object/sign/b/p',
        acknowledgedOffset: 0,
        totalBytes: 10,
      }),
    ).toEqual({ ok: false, reason: 'NOT_OPAQUE_REFERENCE' });

    // Reacquisition after restart re-reads CURRENT authority from the store.
    const st = store();
    const resolve = async (): Promise<FileAuthorityBinding | null> =>
      (
        await resolveCurrentFileReadAuthority(
          st.prisma,
          teacher,
          FILE_ID,
          profiles,
        )
      )?.binding ?? null;
    const bound = (await resolve()) as FileAuthorityBinding;
    const transfer: TransferBinding = {
      authority: bound,
      operation: 'DOWNLOAD',
      expectedBytes: 10,
    };
    expect(
      await decideCapabilityReacquisition(
        transfer,
        restored,
        'resv_0001abcd',
        2,
        resolve,
      ),
    ).toMatchObject({
      reacquire: true,
      resumeOffset: 2,
    });
    expect(
      await decideCapabilityReacquisition(
        transfer,
        restored,
        'resv_other_99',
        4,
        resolve,
      ),
    ).toEqual({
      reacquire: false,
      reason: 'CHECKPOINT_NOT_BOUND',
    });
    st.roles.splice(0, 1); // teacher revoked
    expect(
      await decideCapabilityReacquisition(
        transfer,
        restored,
        'resv_0001abcd',
        4,
        resolve,
      ),
    ).toEqual({
      reacquire: false,
      reason: 'REVOKED',
    });

    // Replay of an expired capability: provider refuses it, the anomaly
    // neither widens access nor implies confirmation, renewal re-checks
    // current (revoked) authority and is denied.
    const capability: DirectBearerCapability = {
      kind: 'DIRECT_BEARER',
      binding: bound,
      issuedAt: new Date('2026-11-26T10:00:00Z'),
      expiresAt: new Date('2026-11-26T10:05:00Z'),
      providerInvalidation: 'UNSUPPORTED',
    };
    expect(
      directCapabilityHonouredByProvider(
        capability,
        new Date('2026-11-26T10:05:00Z'),
        false,
      ),
    ).toBe(false);
    expect(decideTransferAnomaly('CAPABILITY_EXPIRED', restored)).toEqual({
      accessWidened: false,
      confirmationImplied: false,
      discardCapability: true,
      refuseRequest: true,
      persist: restored,
      next: 'REACQUIRE_UNDER_CURRENT_AUTHORITY',
    });
    expect(await decideDirectCapabilityRenewal(capability, resolve)).toEqual({
      ok: false,
      reason: 'REVOKED',
    });
  });
});
