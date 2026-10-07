/**
 * INV-AUTHZ-034 — the discovery client reads every page, requires the pages to
 * agree, validates the wire strictly, maps exactly two server answers to a
 * result and throws on everything else, so an outage is never "nothing is
 * available" (INV-TRUTH-001).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));

import {
  RELEASE_DISCOVERY_MAX_PAGES,
  RELEASE_DISCOVERY_PAGE_SIZE,
  ReleaseDiscoveryError,
  fetchReleaseDiscovery,
  type ReleaseDiscoveryResult,
} from '@/lib/api/release-discovery';
import { RELEASE_AUTHORITY_REFUSAL_CODE } from '@/lib/release/release-refusal';

interface PageOptions {
  ops?: string[];
  digest?: string | null;
  generation?: number | null;
  hasMore?: boolean;
  nextCursor?: string | null;
}

function selected(options: PageOptions = {}) {
  const ids = options.ops ?? [];
  return {
    data: {
      state: 'PROFILE_SELECTED',
      authority: 'UX_HINT_ONLY',
      manifestDigest: options.digest === undefined ? 'sha256:aaa' : options.digest,
      generation: options.generation === undefined ? 3 : options.generation,
      operations: ids.map((catalogueOperationId) => ({ catalogueOperationId, kind: 'HTTP_ROUTE' })),
    },
    meta: {
      limit: 100,
      hasMore: options.hasMore ?? false,
      nextCursor: options.nextCursor ?? null,
    },
  };
}

const noProfile = {
  data: {
    state: 'NO_PROFILE_SELECTED',
    authority: 'UX_HINT_ONLY',
    manifestDigest: null,
    generation: null,
    operations: null,
  },
  meta: { limit: 100, hasMore: false, nextCursor: null },
};

const refused = (body: unknown, status = 503) => Object.assign(new Error('refused'), { response: { status, data: body } });

/** The operations of a selected profile; fails the test for any other answer. */
function operationsOf(result: ReleaseDiscoveryResult): ReadonlySet<string> {
  if (result.kind !== 'PROFILE_SELECTED') {
    throw new Error(`expected a selected profile, got ${result.kind}`);
  }
  return result.operations;
}

beforeEach(() => {
  get.mockReset();
});

describe('fetchReleaseDiscovery results', () => {
  it('returns the enabled operations of a selected profile', async () => {
    get.mockResolvedValueOnce(selected({ ops: ['http.A.list', 'http.B.show'] }));
    const result = await fetchReleaseDiscovery();
    expect(result).toEqual({
      kind: 'PROFILE_SELECTED',
      operations: new Set(['http.A.list', 'http.B.show']),
      manifestDigest: 'sha256:aaa',
      generation: 3,
    });
    expect(get).toHaveBeenCalledWith('/release/discovery', {
      params: { limit: RELEASE_DISCOVERY_PAGE_SIZE },
      __coldStartRetry: true,
    });
  });

  it('treats a selected profile with no enabled operations as selected and empty, not as "no profile"', async () => {
    get.mockResolvedValueOnce(selected({ ops: [] }));
    const result = await fetchReleaseDiscovery();
    expect(result.kind).toBe('PROFILE_SELECTED');
    expect(operationsOf(result).size).toBe(0);
  });

  it('returns the typed no-profile state', async () => {
    get.mockResolvedValueOnce(noProfile);
    expect(await fetchReleaseDiscovery()).toEqual({ kind: 'NO_PROFILE_SELECTED' });
  });

  it('reads every page by following the cursor', async () => {
    get
      .mockResolvedValueOnce(selected({ ops: ['http.A.one'], hasMore: true, nextCursor: 'cursor-1' }))
      .mockResolvedValueOnce(selected({ ops: ['http.B.two'], hasMore: true, nextCursor: 'cursor-2' }))
      .mockResolvedValueOnce(selected({ ops: ['http.C.three'] }));
    const result = await fetchReleaseDiscovery();
    expect(operationsOf(result)).toEqual(new Set(['http.A.one', 'http.B.two', 'http.C.three']));
    expect(get).toHaveBeenCalledTimes(3);
    expect(get.mock.calls[1][1]).toEqual({
      params: { limit: 100, cursor: 'cursor-1' },
      __coldStartRetry: true,
    });
    expect(get.mock.calls[2][1]).toEqual({
      params: { limit: 100, cursor: 'cursor-2' },
      __coldStartRetry: true,
    });
  });

  it('also reads a response that arrives wrapped as { data, meta } inside data', async () => {
    const page = selected({ ops: ['http.A.list'] });
    get.mockResolvedValueOnce({ data: { data: page.data, meta: page.meta } });
    const result = await fetchReleaseDiscovery();
    expect(operationsOf(result)).toEqual(new Set(['http.A.list']));
  });
});

describe('fetchReleaseDiscovery refusals', () => {
  it.each([
    ['the filter envelope', { success: false, error: { code: RELEASE_AUTHORITY_REFUSAL_CODE } }],
    ['a raw guard body', { statusCode: 503, error: 'Service Unavailable', code: RELEASE_AUTHORITY_REFUSAL_CODE }],
  ])('maps a 503 refusal in %s to UNAVAILABLE', async (_name, body) => {
    get.mockRejectedValueOnce(refused(body));
    expect(await fetchReleaseDiscovery()).toEqual({ kind: 'UNAVAILABLE' });
  });

  it('maps a refusal on a later page to UNAVAILABLE as well', async () => {
    get
      .mockResolvedValueOnce(selected({ ops: ['http.A.one'], hasMore: true, nextCursor: 'cursor-1' }))
      .mockRejectedValueOnce(refused({ error: { code: RELEASE_AUTHORITY_REFUSAL_CODE } }));
    expect(await fetchReleaseDiscovery()).toEqual({ kind: 'UNAVAILABLE' });
  });

  it.each([
    ['a 503 without the refusal code', refused({ error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 500', refused({ error: { code: 'INTERNAL_SERVER_ERROR' } }, 500)],
    ['a 401', refused({ error: { code: 'UNAUTHORIZED' } }, 401)],
    ['a 403', refused({ error: { code: 'FORBIDDEN' } }, 403)],
    ['a network failure with no response', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
  ])('throws on %s instead of reporting "nothing is available"', async (_name, error) => {
    get.mockRejectedValueOnce(error);
    await expect(fetchReleaseDiscovery()).rejects.toBe(error);
  });
});

describe('fetchReleaseDiscovery rejects what it cannot trust', () => {
  /** Queue one page and start a read; the caller asserts on the rejection. */
  const readOf = (page: unknown) => {
    get.mockResolvedValueOnce(page);
    return fetchReleaseDiscovery();
  };
  const withData = (patch: Record<string, unknown>) => {
    const base = selected({ ops: ['http.A.list'] });
    return { ...base, data: { ...base.data, ...patch } };
  };

  it('requires the page to call itself a UX hint, with a typed error', async () => {
    await expect(readOf(withData({ authority: 'AUTHORITATIVE' }))).rejects.toBeInstanceOf(ReleaseDiscoveryError);
    await expect(readOf(withData({ authority: 'AUTHORITATIVE' }))).rejects.toThrow(
      /^Release discovery rejected: .*UX_HINT_ONLY/,
    );
    await expect(readOf(withData({ authority: undefined }))).rejects.toThrow(/UX_HINT_ONLY/);
  });

  it('rejects an unknown state and a non-object page', async () => {
    await expect(readOf(withData({ state: 'ENABLED' }))).rejects.toThrow(/unknown state/);
    await expect(readOf({ data: 'oops', meta: { hasMore: false } })).rejects.toThrow(/not an object/);
  });

  it('rejects a selected profile without a digest or a valid generation', async () => {
    await expect(readOf(withData({ manifestDigest: null }))).rejects.toThrow(/manifest digest/);
    await expect(readOf(withData({ manifestDigest: '' }))).rejects.toThrow(/manifest digest/);
    await expect(readOf(withData({ generation: -1 }))).rejects.toThrow(/generation/);
    await expect(readOf(withData({ generation: 1.5 }))).rejects.toThrow(/generation/);
    await expect(readOf(withData({ generation: '3' }))).rejects.toThrow(/generation/);
  });

  it('rejects an operation list that is missing or malformed', async () => {
    await expect(readOf(withData({ operations: null }))).rejects.toThrow(/no operation list/);
    await expect(
      readOf(withData({ operations: [{ catalogueOperationId: 'http.', kind: 'HTTP_ROUTE' }] })),
    ).rejects.toThrow(/malformed/);
    await expect(
      readOf(withData({ operations: [{ catalogueOperationId: 'edge.fn', kind: 'HTTP_ROUTE' }] })),
    ).rejects.toThrow(/malformed/);
    await expect(
      readOf(withData({ operations: [{ catalogueOperationId: 'http.A.list', kind: 'EDGE_FUNCTION' }] })),
    ).rejects.toThrow(/malformed/);
    await expect(
      readOf(withData({ operations: [{ catalogueOperationId: 7, kind: 'HTTP_ROUTE' }] })),
    ).rejects.toThrow(/malformed/);
    await expect(readOf(withData({ operations: ['http.A.list'] }))).rejects.toThrow(/malformed/);
  });

  it('rejects a no-profile page that carries profile data', async () => {
    const operations = [{ catalogueOperationId: 'http.A.list', kind: 'HTTP_ROUTE' }];
    await expect(
      readOf({ ...noProfile, data: { ...noProfile.data, operations } }),
    ).rejects.toThrow(/carries profile data/);
    await expect(
      readOf({ ...noProfile, data: { ...noProfile.data, manifestDigest: 'sha256:aaa' } }),
    ).rejects.toThrow(/carries profile data/);
  });
});

describe('fetchReleaseDiscovery consistency', () => {
  const twoPages = (second: PageOptions) => {
    get
      .mockResolvedValueOnce(selected({ ops: ['http.A.one'], hasMore: true, nextCursor: 'cursor-1' }))
      .mockResolvedValueOnce(selected({ ops: ['http.B.two'], ...second }));
  };

  it('accepts pages that agree on the digest and the generation', async () => {
    twoPages({});
    expect((await fetchReleaseDiscovery()).kind).toBe('PROFILE_SELECTED');
  });

  it('discards a read whose manifest digest changed between pages', async () => {
    twoPages({ digest: 'sha256:bbb' });
    await expect(fetchReleaseDiscovery()).rejects.toThrow(/changed while it was being read/);
  });

  it('discards a read whose generation changed between pages', async () => {
    twoPages({ generation: 4 });
    await expect(fetchReleaseDiscovery()).rejects.toThrow(/changed while it was being read/);
  });

  it('discards a read that flips from a selected profile to no profile', async () => {
    get
      .mockResolvedValueOnce(selected({ ops: ['http.A.one'], hasMore: true, nextCursor: 'cursor-1' }))
      .mockResolvedValueOnce(noProfile);
    await expect(fetchReleaseDiscovery()).rejects.toThrow(/changed while it was being read/);
  });
});

describe('fetchReleaseDiscovery stays bounded', () => {
  it('stops a cursor that does not advance', async () => {
    get.mockResolvedValue(selected({ ops: ['http.A.one'], hasMore: true, nextCursor: 'same' }));
    await expect(fetchReleaseDiscovery()).rejects.toThrow(/did not advance its cursor/);
    expect(get.mock.calls.length).toBeLessThanOrEqual(3);
  });

  it('stops after the page cap even when the cursor keeps advancing', async () => {
    let n = 0;
    get.mockImplementation(async () =>
      selected({ ops: [`http.A.op${n}`], hasMore: true, nextCursor: `cursor-${n++}` }),
    );
    await expect(fetchReleaseDiscovery()).rejects.toThrow(/more than/);
    expect(get.mock.calls.length).toBeLessThanOrEqual(RELEASE_DISCOVERY_MAX_PAGES + 1);
  });

  it('rejects an empty page that claims more data', async () => {
    get
      .mockResolvedValueOnce(selected({ ops: [], hasMore: true, nextCursor: 'cursor-1' }))
      .mockResolvedValueOnce(selected({ ops: ['http.A.one'] }));
    await expect(fetchReleaseDiscovery()).rejects.toThrow(/an empty page claimed more data/);
  });
});
