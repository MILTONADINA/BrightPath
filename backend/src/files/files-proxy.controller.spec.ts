/**
 * Feature 26 FR-010 / US-26.6 row test for the NestJS streaming proxy read
 * (GET /files/:id/content). Scenarios: BP-FILE-REVOCATION-BOUNDARY-AC-001,
 * BP-BLUEPRINT-0010-R02-AC-001, BP-BLUEPRINT-0097-R02-AC-001.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { FileCustodyState } from '../common/custody/file-custody-state';
import type { PrismaService } from '../prisma/prisma.service';
import {
  FileProxyProfile,
  FileProxyProfileSource,
  ProxySink,
  disabledFileProxyProfileSource,
  parseSingleByteRange,
  serveFileThroughProxy,
} from './files-proxy-stream.helper';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A1 = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
const SCHOOL_A2 = 'a2a2a2a2-a2a2-4a2a-8a2a-a2a2a2a2a2a2';
const TEACHER = '33333333-3333-4333-8333-333333333333';
const FILE_ID = '44444444-4444-4444-8444-444444444444';
const BYTES = Buffer.from('0123456789');

function record(state: string | null = FileCustodyState.USABLE) {
  return {
    id: FILE_ID,
    path: `${TENANT_A}/document/2026/obj.pdf`,
    file_name: 'report card.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(BYTES.length),
    organization_id: SCHOOL_A1,
    custody_state: state,
    uploaded_by: null,
    entity_type: null,
    entity_id: null,
    created_at: new Date('2026-11-01T00:00:00Z'),
  };
}

function profileSource(
  profiles: (FileProxyProfile | null)[],
): FileProxyProfileSource {
  let i = 0;
  return {
    current: async () => profiles[Math.min(i++, profiles.length - 1)],
  };
}

const PROFILE: FileProxyProfile = {
  declaration: { profileId: 'test-profile', maxBytes: 4, maxMillis: 60_000 },
  generation: 7,
};

function harness(opts: {
  rolesByCall?: { role: string; organization_id: string | null }[][];
  state?: string | null;
}) {
  const rolesByCall = opts.rolesByCall ?? [
    [{ role: 'teacher', organization_id: SCHOOL_A1 }],
  ];
  let call = 0;
  const findMany = jest.fn(
    async () => rolesByCall[Math.min(call++, rolesByCall.length - 1)],
  );
  const findFirst = jest.fn(async () =>
    record(opts.state === undefined ? FileCustodyState.USABLE : opts.state),
  );
  const prisma = {
    user_roles: { findMany },
    file_records: { findFirst },
  } as unknown as PrismaService;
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
    setHeader(n, v) {
      headers[n] = v;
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
  return { prisma, findMany, findFirst, sink, written, headers, fetchObject };
}

const caller = { tenantId: TENANT_A, userId: TEACHER };

describe('FR-010 proxy read: GET /files/:id/content', () => {
  it('is disabled (503 code) when no release profile declares the boundary', async () => {
    const h = harness({});
    await expect(
      serveFileThroughProxy(
        {
          prisma: h.prisma,
          profiles: disabledFileProxyProfileSource,
          fetchObject: h.fetchObject,
        },
        caller,
        FILE_ID,
        undefined,
        h.sink,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.STORAGE_PROXY_PROFILE_UNAVAILABLE,
    });
    expect(h.fetchObject).not.toHaveBeenCalled();
  });

  it.each([FileCustodyState.QUARANTINED, FileCustodyState.REJECTED, null])(
    'never streams a %s file',
    async (state) => {
      const h = harness({ state });
      await expect(
        serveFileThroughProxy(
          {
            prisma: h.prisma,
            profiles: profileSource([PROFILE]),
            fetchObject: h.fetchObject,
          },
          caller,
          FILE_ID,
          undefined,
          h.sink,
        ),
      ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
      expect(h.fetchObject).not.toHaveBeenCalled();
    },
  );

  it('carries the tenant predicate and the school scope on every record read', async () => {
    const h = harness({});
    await serveFileThroughProxy(
      {
        prisma: h.prisma,
        profiles: profileSource([PROFILE]),
        fetchObject: h.fetchObject,
      },
      caller,
      FILE_ID,
      undefined,
      h.sink,
    );
    expect(Array.from(h.findFirst.mock.calls).length).toBeGreaterThan(0);
    for (const [args] of h.findFirst.mock.calls as unknown as [
      { where: Record<string, unknown> },
    ][]) {
      expect(args.where).toMatchObject({
        id: FILE_ID,
        tenant_id: TENANT_A,
        deleted_at: null,
      });
      expect(JSON.stringify(args.where)).toContain(SCHOOL_A1);
    }
  });

  it('streams a USABLE file with private, no-store, nosniff, attachment headers', async () => {
    const h = harness({});
    const out = await serveFileThroughProxy(
      {
        prisma: h.prisma,
        profiles: profileSource([PROFILE]),
        fetchObject: h.fetchObject,
      },
      caller,
      FILE_ID,
      undefined,
      h.sink,
    );
    expect(out).toEqual({ completed: true, deliveredBytes: 10 });
    expect(Buffer.concat(h.written).equals(BYTES)).toBe(true);
    expect(h.sink.statusCode).toBe(200);
    expect(h.headers['Cache-Control']).toBe('private, no-store');
    expect(h.headers['X-Content-Type-Options']).toBe('nosniff');
    expect(h.headers['Content-Disposition']).toMatch(/^attachment;/);
    // every chunk respects the declared boundary
    expect(
      h.written.every((c) => c.length <= PROFILE.declaration.maxBytes),
    ).toBe(true);
  });

  it('stops before the next chunk when the school role is revoked mid-stream; bytes are not recalled', async () => {
    const h = harness({
      rolesByCall: [
        [{ role: 'teacher', organization_id: SCHOOL_A1 }],
        [{ role: 'teacher', organization_id: SCHOOL_A1 }],
        [{ role: 'teacher', organization_id: SCHOOL_A2 }],
      ],
    });
    h.findFirst
      .mockResolvedValueOnce(record())
      .mockResolvedValueOnce(record())
      .mockResolvedValueOnce(null as never);
    const out = await serveFileThroughProxy(
      {
        prisma: h.prisma,
        profiles: profileSource([PROFILE]),
        fetchObject: h.fetchObject,
      },
      caller,
      FILE_ID,
      undefined,
      h.sink,
    );
    expect(out.completed).toBe(false);
    expect(out.deliveredBytes).toBe(4);
    expect(out.stop).toMatchObject({
      boundary: 'CHUNK',
      reason: 'REVOKED',
      recallable: false,
    });
    expect(Buffer.concat(h.written).length).toBe(4);
    expect(h.sink.aborted).toBe(true);
    expect(h.sink.ended).toBe(false);
  });

  it('stops at the next boundary when the profile generation changes', async () => {
    const h = harness({});
    const out = await serveFileThroughProxy(
      {
        prisma: h.prisma,
        profiles: profileSource([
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
    expect(out.completed).toBe(false);
    expect(out.stop).toMatchObject({
      reason: 'MISMATCH',
      dimensions: ['PROFILE_GENERATION'],
    });
  });

  it('denies before the first byte when authority is gone at the gate', async () => {
    const h = harness({
      rolesByCall: [[{ role: 'teacher', organization_id: SCHOOL_A1 }], []],
    });
    await expect(
      serveFileThroughProxy(
        {
          prisma: h.prisma,
          profiles: profileSource([PROFILE]),
          fetchObject: h.fetchObject,
        },
        caller,
        FILE_ID,
        undefined,
        h.sink,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.STORAGE_PROXY_BOUNDARY_DENIED });
    expect(h.written).toHaveLength(0);
  });

  it('serves one range as 206 after revalidating the RANGE boundary', async () => {
    const h = harness({});
    const out = await serveFileThroughProxy(
      {
        prisma: h.prisma,
        profiles: profileSource([PROFILE]),
        fetchObject: h.fetchObject,
      },
      caller,
      FILE_ID,
      'bytes=2-5',
      h.sink,
    );
    expect(out.completed).toBe(true);
    expect(h.sink.statusCode).toBe(206);
    expect(h.headers['Content-Range']).toBe('bytes 2-5/10');
    expect(Buffer.concat(h.written).toString()).toBe('2345');
    // initial resolve + FIRST_BYTE + RANGE each re-read role rows
    expect(h.findMany.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it.each(['bytes=5-2', 'bytes=0-1,4-5', 'bytes=20-', 'items=0-1', 'bytes=-0'])(
    'refuses an unsatisfiable range %s',
    (header) => {
      expect(() => parseSingleByteRange(header, 10)).toThrow(
        expect.objectContaining({
          code: ErrorCode.STORAGE_PROXY_RANGE_NOT_SATISFIABLE,
        }),
      );
    },
  );
});
