/**
 * Feature 51 (BPB-API-AUTHORITY) D2 anchors: the policy inputs the HTTP
 * inventory, the BFF HTTP policy and the credentialed CORS policy are built
 * from. Each case asserts the stated behaviour against the real helpers.
 */
import type { Request } from 'express';
import { buildApiAuthorityInventory } from './api-inventory/api-authority-inventory.builder';
import type {
  ApiAuthorityInventoryEvidence,
  ApiAuthorityOpenApiDocument,
} from './api-inventory/api-authority-inventory.types';
import {
  ApiAuthorityCorsPolicy,
  apiAuthorityBffCorsBinding,
} from './api-authority-cors-policy.helper';
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';

const ORIGIN = 'https://portal.brightpath.example';
const crypto = new BffSessionCrypto('k1', [
  {
    id: 'k1',
    handleKey: Buffer.alloc(32, 41),
    encryptionKey: Buffer.alloc(32, 43),
  },
]);
const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);
const handle = crypto.createHandle().handle;

type HttpRequest = Pick<Request, 'method' | 'headers' | 'rawHeaders'>;

function httpRequest(
  method: string,
  overrides: Record<string, string | undefined> = {},
): HttpRequest {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries({
    cookie: `${BFF_COOKIE}=${handle}`,
    origin: ORIGIN,
    'sec-fetch-site': 'same-origin',
    'sec-fetch-mode': 'cors',
    'sec-fetch-dest': 'empty',
    'x-bp-csrf': policy.csrfToken(handle),
    ...overrides,
  })) {
    if (value !== undefined) headers[name] = value;
  }
  return { method, headers, rawHeaders: Object.entries(headers).flat() };
}

const ARTIFACT = 'sha256:policy-input-artifact';
const KEY = 'GET /v1/policy/route';
const document: ApiAuthorityOpenApiDocument = {
  paths: {
    '/v1/policy/route': {
      get: {
        operationId: 'PolicyRoute_get',
        responses: { '200': { description: 'ok' } },
      },
    },
  },
};

function evidence(
  partial: Partial<ApiAuthorityInventoryEvidence> = {},
): ApiAuthorityInventoryEvidence {
  return {
    artifact_digest: ARTIFACT,
    behavior: [],
    release: [],
    handler_contract_violations: [],
    ...partial,
  };
}

const entryFor = (input: ApiAuthorityInventoryEvidence) => {
  const [entry] = buildApiAuthorityInventory(document, input);
  expect(entry.operation_key).toBe(KEY);
  return entry;
};

describe('BPB-API-AUTHORITY policy input', () => {
  it('BP-BLUEPRINT-0380-AC-001 keeps schema presence, behavior evidence and release-completion evidence as three separate facts', () => {
    // Schema presence alone: neither evidence fact is inferred from it.
    const bare = entryFor(evidence());
    expect(bare.schema_present.current).toBe(true);
    expect(bare.behavior_evidence_current).toEqual({
      current: false,
      reason: 'NO_EVIDENCE',
      artifact_binding: null,
    });
    expect(bare.release_evidence_current).toMatchObject({
      current: false,
      reason: 'BEHAVIOR_NOT_CURRENT',
    });

    // A complete release chain without behaviour evidence is still not current.
    const releaseOnly = entryFor(
      evidence({
        release: [
          {
            operation_key: KEY,
            chain_complete: true,
            artifact_digest: ARTIFACT,
          },
        ],
      }),
    );
    expect(releaseOnly.behavior_evidence_current.current).toBe(false);
    expect(releaseOnly.release_evidence_current).toMatchObject({
      current: false,
      reason: 'BEHAVIOR_NOT_CURRENT',
    });

    // Behaviour evidence becomes current on its own; release stays separate.
    const passed = {
      operation_key: KEY,
      passed: true,
      artifact_digest: ARTIFACT,
    };
    const behaviorOnly = entryFor(evidence({ behavior: [passed] }));
    expect(behaviorOnly.behavior_evidence_current).toEqual({
      current: true,
      reason: 'CURRENT',
      artifact_binding: ARTIFACT,
    });
    expect(behaviorOnly.release_evidence_current).toMatchObject({
      current: false,
      reason: 'NO_EVIDENCE',
    });

    // Evidence bound to another artifact, or a failing record, is never current.
    const stale = entryFor(
      evidence({ behavior: [{ ...passed, artifact_digest: 'sha256:other' }] }),
    );
    expect(stale.behavior_evidence_current).toEqual({
      current: false,
      reason: 'EVIDENCE_BOUND_TO_OTHER_ARTIFACT',
      artifact_binding: 'sha256:other',
    });
    const failing = entryFor(
      evidence({ behavior: [passed, { ...passed, passed: false }] }),
    );
    expect(failing.behavior_evidence_current.reason).toBe('EVIDENCE_FAILED');

    // An incomplete chain keeps release non-current even with behaviour current.
    const incomplete = entryFor(
      evidence({
        behavior: [passed],
        release: [
          {
            operation_key: KEY,
            chain_complete: false,
            artifact_digest: ARTIFACT,
          },
        ],
      }),
    );
    expect(incomplete.behavior_evidence_current.current).toBe(true);
    expect(incomplete.release_evidence_current.reason).toBe('CHAIN_INCOMPLETE');

    // Only all three inputs together make all three facts current.
    const complete = entryFor(
      evidence({
        behavior: [passed],
        release: [
          {
            operation_key: KEY,
            chain_complete: true,
            artifact_digest: ARTIFACT,
          },
        ],
      }),
    );
    expect(
      [
        complete.schema_present,
        complete.behavior_evidence_current,
        complete.release_evidence_current,
      ].map((fact) => fact.current),
    ).toEqual([true, true, true]);
    expect(Object.keys(complete)).toEqual(
      expect.arrayContaining([
        'schema_present',
        'behavior_evidence_current',
        'release_evidence_current',
      ]),
    );
  });

  it('BP-BLUEPRINT-0381-BFF-AC-001 requires an exact origin, fetch metadata and CSRF policy for unsafe cookie requests and a safe-read policy without a mandatory Origin', () => {
    // Unsafe cookie requests with every signal correct are admitted.
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(() =>
        policy.assertRequest(httpRequest(method), handle),
      ).not.toThrow();
    }
    // Each signal, mutated one at a time, denies the unsafe request.
    const mutations: Array<Record<string, string | undefined>> = [
      { origin: undefined },
      { origin: 'https://evil.example' },
      { origin: `${ORIGIN}.evil.example` },
      { 'sec-fetch-site': 'same-site' },
      { 'sec-fetch-site': 'cross-site' },
      { 'sec-fetch-mode': 'navigate' },
      { 'sec-fetch-dest': 'document' },
      { 'x-bp-csrf': undefined },
      { 'x-bp-csrf': 'A'.repeat(43) },
      { 'x-bp-csrf': 'short' },
    ];
    for (const mutation of mutations) {
      expect(() =>
        policy.assertRequest(httpRequest('POST', mutation), handle),
      ).toThrow('Web session request refused');
    }

    // A same-origin safe read needs neither a browser Origin nor a CSRF value.
    for (const method of ['GET', 'HEAD']) {
      expect(() =>
        policy.assertRequest(
          httpRequest(method, { origin: undefined, 'x-bp-csrf': undefined }),
          handle,
        ),
      ).not.toThrow();
    }
    // A safe read that does present an Origin must present the exact one,
    // and Fetch Metadata still applies to reads.
    expect(() =>
      policy.assertRequest(
        httpRequest('GET', { origin: 'https://evil.example' }),
        handle,
      ),
    ).toThrow();
    expect(() =>
      policy.assertRequest(
        httpRequest('GET', { 'sec-fetch-site': 'cross-site' }),
        handle,
      ),
    ).toThrow();

    // The policy is only constructible for one exact https origin.
    for (const bad of [
      `${ORIGIN}/`,
      'http://portal.brightpath.example',
      'https://*.example',
    ]) {
      expect(() => new BffHttpPolicy(bad, 3600, crypto)).toThrow(
        'Invalid BFF HTTP policy',
      );
    }
    // The CSRF value is bound to the session and is not the handle or its digest.
    const csrf = policy.csrfToken(handle);
    expect(csrf).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(csrf).not.toContain(handle);
    expect(csrf).not.toBe(policy.csrfToken(crypto.createHandle().handle));
  });

  it('BP-BLUEPRINT-0383-AC-001 rejects ambiguous credential modes and header-inferred origins in the intake policy', () => {
    // Cookie plus Bearer is ambiguous and is refused before a handle is selected.
    expect(() =>
      policy.sessionHandle(
        httpRequest('POST', { authorization: 'Bearer native-canary' }),
      ),
    ).toThrow('Web session request refused');
    // Two portal cookies, or a sensitive header sent twice, are ambiguous too.
    expect(() =>
      policy.sessionHandle(
        httpRequest('POST', {
          cookie: `${BFF_COOKIE}=${handle}; ${BFF_COOKIE}=${handle}`,
        }),
      ),
    ).toThrow();
    const doubled = httpRequest('POST');
    doubled.rawHeaders.push('origin', ORIGIN);
    expect(() => policy.sessionHandle(doubled)).toThrow();
    // Bearer alone stays a native credential: no portal handle is selected.
    expect(
      policy.sessionHandle(
        httpRequest('GET', {
          cookie: undefined,
          authorization: 'Bearer native-token',
        }),
      ),
    ).toBeNull();

    // Host and forwarded headers never stand in for the configured origin.
    const inferred = {
      host: 'evil.example',
      'x-forwarded-host': 'evil.example',
      'x-forwarded-proto': 'https',
      forwarded: 'host=evil.example;proto=https',
    };
    expect(() =>
      policy.assertRequest(
        httpRequest('POST', { ...inferred, origin: 'https://evil.example' }),
        handle,
      ),
    ).toThrow();
    expect(() =>
      policy.assertRequest(
        httpRequest('POST', { ...inferred, origin: undefined }),
        handle,
      ),
    ).toThrow();

    // Credentialed CORS is granted to the exact configured origin only, never
    // to an absent or header-derived one.
    const cors = new ApiAuthorityCorsPolicy({
      staticOrigins: ['https://www.brightpath.example'],
      allowLoopback: false,
      bff: { enabled: true, origin: ORIGIN },
    });
    expect(cors.decide(ORIGIN)).toEqual({
      allowOrigin: ORIGIN,
      credentials: true,
    });
    expect(cors.decide(undefined)).toBeNull();
    expect(cors.decide('https://evil.example')).toBeNull();
    expect(
      cors.decideCredentialed('https://www.brightpath.example'),
    ).toBeNull();
    // A malformed enable flag closes credentialed CORS instead of falling back
    // to the legacy origin lists, whatever origin is configured.
    expect(
      apiAuthorityBffCorsBinding({
        BFF_WEB_SESSION_ENABLED: 'yes',
        BFF_PORTAL_ORIGIN: ORIGIN,
      }),
    ).toEqual({ enabled: true, origin: null });
    const closed = new ApiAuthorityCorsPolicy({
      staticOrigins: [ORIGIN],
      allowLoopback: false,
      bff: { enabled: true, origin: null },
    });
    expect(closed.decideCredentialed(ORIGIN)).toBeNull();
  });
});
