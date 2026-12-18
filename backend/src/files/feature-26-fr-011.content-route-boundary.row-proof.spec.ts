/**
 * Feature 26 row proof — BP-FILE-REVOCATION-BOUNDARY-001 FR-011 on the real
 * GET /files/:id/content handler (FileLifecycleReadController.content).
 *
 * The handler must deliver bytes only through the shared gated stream
 * (serveFileThroughProxy -> FileProxyRevalidationGate): a revocation that
 * lands between two chunks stops every further byte and aborts the
 * response, and delivered bytes are never claimed recalled. With proxy
 * reads disabled by the profile the route is unchanged: 503 before any read.
 */
import { FileCustodyState } from '../common/custody/file-custody-state';
import { ErrorCode } from '../common/errors/error-codes';
import { FileLifecycleReadController } from './file-lifecycle-read.controller';
import {
  disabledFileProxyProfileSource,
  type FileProxyProfileSource,
} from './files-proxy-stream.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = 'a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1';
const TEACHER = '33333333-3333-4333-8333-333333333333';
const FILE_ID = '44444444-4444-4444-8444-444444444444';
const BYTES = Buffer.from('0123456789');
const ENABLED: FileProxyProfileSource = {
  current: async () => ({
    declaration: { profileId: 'test-profile', maxBytes: 4, maxMillis: 60_000 },
    generation: 7,
  }),
};

function harness(profiles: FileProxyProfileSource) {
  const state = { revoked: false, revokeAfterWrites: Infinity };
  const findMany = jest.fn(async () =>
    state.revoked ? [] : [{ role: 'teacher', organization_id: SCHOOL }],
  );
  const findFirst = jest.fn(async () => ({
    id: FILE_ID,
    path: `${TENANT}/document/2026/obj.pdf`,
    file_name: 'report card.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(BYTES.length),
    organization_id: SCHOOL,
    custody_state: FileCustodyState.USABLE,
    uploaded_by: null,
    entity_type: null,
    entity_id: null,
    created_at: new Date('2026-11-01T00:00:00Z'),
  }));
  const prisma = { user_roles: { findMany }, file_records: { findFirst } };
  const reader = {
    readContent: jest.fn(async () => ({
      bytes: BYTES,
      mimeType: 'application/pdf',
      fileName: 'x',
    })),
    describe: jest.fn(),
  };
  const written: Buffer[] = [];
  const headers: Record<string, string> = {};
  const res = {
    statusCode: undefined as number | undefined,
    status: jest.fn((code: number) => {
      res.statusCode = code;
      return res;
    }),
    setHeader: jest.fn((name: string, value: string) => {
      headers[name] = value;
    }),
    write: jest.fn((chunk: Buffer, cb: (err?: Error | null) => void) => {
      written.push(Buffer.from(chunk));
      // Revocation lands between this chunk and the next one.
      if (written.length >= state.revokeAfterWrites) state.revoked = true;
      cb();
      return true;
    }),
    end: jest.fn(),
    destroy: jest.fn(),
    set: jest.fn(),
    send: jest.fn(),
  };
  const controller = new FileLifecycleReadController(
    prisma as never,
    reader as never,
    profiles,
  );
  const req = {
    user: { tenant_id: TENANT, sub: TEACHER },
    headers: {},
  } as never;
  const run = () =>
    controller.content(
      FILE_ID,
      { organization_id: SCHOOL } as never,
      req,
      res as never,
    );
  return { state, findMany, reader, res, written, headers, run };
}

async function codeOf(
  run: () => Promise<unknown>,
): Promise<string | undefined> {
  try {
    await run();
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

describe('BP-FILE-REVOCATION-BOUNDARY-001 FR-011 NOT_PROVEN (no approved release profile declares the per-boundary exposure, and the product-copy, audit, rights and incident statements are not asserted; see feature-26-us-26-6-fr-011.row-proof.spec.ts) content route streams only through the revalidation gate', () => {
  it('BP-FILE-REVOCATION-BOUNDARY-001 FR-011 NOT_PROVEN (no approved release profile declares the per-boundary exposure, and the product-copy, audit, rights and incident statements are not asserted; see feature-26-us-26-6-fr-011.row-proof.spec.ts) content route stops further bytes when authority is revoked between chunks and never claims recall', async () => {
    const h = harness(ENABLED);
    h.state.revokeAfterWrites = 1;
    await h.run();
    expect(Buffer.concat(h.written).toString()).toBe('0123');
    expect(h.res.write).toHaveBeenCalledTimes(1);
    expect(h.res.statusCode).toBe(200);
    expect(h.res.destroy).toHaveBeenCalledTimes(1);
    expect(h.res.end).not.toHaveBeenCalled();
    // The pre-gate whole-file send path is gone.
    expect(h.res.send).not.toHaveBeenCalled();
    expect(h.res.set).not.toHaveBeenCalled();
  });

  it('BP-FILE-REVOCATION-BOUNDARY-001 FR-011 NOT_PROVEN (no approved release profile declares the per-boundary exposure, and the product-copy, audit, rights and incident statements are not asserted; see feature-26-us-26-6-fr-011.row-proof.spec.ts) content route delivers every chunk of the verified bytes through the gate while authority holds', async () => {
    const h = harness(ENABLED);
    await h.run();
    expect(h.reader.readContent).toHaveBeenCalledTimes(1);
    expect(h.res.write).toHaveBeenCalledTimes(3);
    expect(h.written.map((b) => b.length)).toEqual([4, 4, 2]);
    expect(Buffer.concat(h.written)).toEqual(BYTES);
    expect(h.res.end).toHaveBeenCalledTimes(1);
    expect(h.res.destroy).not.toHaveBeenCalled();
    expect(h.headers).toMatchObject({
      'Content-Type': 'application/pdf',
      'Content-Length': String(BYTES.length),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    expect(h.res.send).not.toHaveBeenCalled();
  });

  it.each([
    ['the default disabled profile source', disabledFileProxyProfileSource],
    [
      'an invalid boundary declaration',
      {
        current: async () => ({
          declaration: { profileId: '', maxBytes: 0, maxMillis: 0 },
          generation: 1,
        }),
      },
    ],
  ])(
    'BP-FILE-REVOCATION-BOUNDARY-001 FR-011 NOT_PROVEN (no approved release profile declares the per-boundary exposure, and the product-copy, audit, rights and incident statements are not asserted; see feature-26-us-26-6-fr-011.row-proof.spec.ts) content route with proxy reads disabled (%s) is unchanged: 503 before any read or byte',
    async (_label, source) => {
      const h = harness(source as FileProxyProfileSource);
      expect(await codeOf(h.run)).toBe(
        ErrorCode.STORAGE_PROXY_PROFILE_UNAVAILABLE,
      );
      expect(h.findMany).not.toHaveBeenCalled();
      expect(h.reader.readContent).not.toHaveBeenCalled();
      expect(h.res.status).not.toHaveBeenCalled();
      expect(h.res.setHeader).not.toHaveBeenCalled();
      expect(h.res.write).not.toHaveBeenCalled();
      expect(h.res.send).not.toHaveBeenCalled();
    },
  );
});
