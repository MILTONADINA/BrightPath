/**
 * Feature 51 (BPB-API-AUTHORITY) D5 acceptance anchors.
 *
 * The inventory case runs the full report pipeline (OpenAPI document, evidence,
 * release decision). The two BFF cases run real HTTP through Nest/Express with
 * the real BffHttpPolicy as the intake step; the server-held provider
 * credentials and the effect are test doubles, so every assertion is about
 * ordering (deny before principal/effect) and about what reaches the browser.
 */
import {
  type CanActivate,
  Controller,
  type ExecutionContext,
  Get,
  type INestApplication,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import request = require('supertest');
import { BffSessionCrypto } from '../auth/bff-session-crypto.helper';
import { BFF_COOKIE, BffHttpPolicy } from '../auth/bff-http-policy.helper';
import { sweepApiAuthorityCanaries } from './api-authority-canary-sweep.helper';
import {
  buildApiAuthorityInventoryReport,
  pageApiAuthorityInventoryReport,
} from './api-inventory/api-authority-inventory.report';
import type { ApiAuthorityOpenApiDocument } from './api-inventory/api-authority-inventory.types';

const ORIGIN = 'https://portal.brightpath.example';
const ACCESS_CANARY =
  'eyJhbGciOiJIUzI1NiJ9.acceptance-access-canary.c2lnbmF0dXJl';
const REFRESH_CANARY = 'acceptance-refresh-canary-0f1e2d3c4b5a';
const canaries = [
  { label: 'provider-access-token', value: ACCESS_CANARY },
  { label: 'provider-refresh-token', value: REFRESH_CANARY },
];

const crypto = new BffSessionCrypto('k1', [
  {
    id: 'k1',
    handleKey: Buffer.alloc(32, 51),
    encryptionKey: Buffer.alloc(32, 53),
  },
]);
const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);
const handle = crypto.createHandle().handle;

/** Server-held provider credentials for the session; never sent to the browser. */
const serverHeldCredentials = {
  accessToken: ACCESS_CANARY,
  refreshToken: REFRESH_CANARY,
};
const principalDerived = jest.fn();
const effect = jest.fn();

/** Intake step: the real policy decides before any credential or principal. */
class AcceptanceIntakeGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const selected = policy.sessionHandle(req);
    if (selected === null) throw new UnauthorizedException();
    policy.assertRequest(req, selected);
    // Only now is the server-side credential selected and a principal derived.
    principalDerived(serverHeldCredentials.accessToken.length > 0);
    return true;
  }
}

@Controller('acceptance')
class AcceptanceController {
  @Get('read')
  read() {
    return { items: [{ id: 'r1' }] };
  }

  @Post('write')
  write() {
    effect();
    return { ok: true };
  }
}

const browserHeaders = (overrides: Record<string, string | undefined> = {}) => {
  const all: Record<string, string | undefined> = {
    Cookie: `${BFF_COOKIE}=${handle}`,
    Origin: ORIGIN,
    'Sec-Fetch-Site': 'same-origin',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Dest': 'empty',
    'X-BP-CSRF': policy.csrfToken(handle),
    ...overrides,
  };
  return Object.fromEntries(
    Object.entries(all).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
};

describe('BPB-API-AUTHORITY acceptance', () => {
  let app: INestApplication;

  beforeEach(async () => {
    principalDerived.mockReset();
    effect.mockReset();
    const module = await Test.createTestingModule({
      controllers: [AcceptanceController],
    }).compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalGuards(new AcceptanceIntakeGuard());
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  it('BP-BLUEPRINT-0380-AC-001 an inventory entry cannot become behavior-complete or release-complete from schema presence alone', () => {
    const digest = 'sha256:acceptance-artifact';
    const paths: NonNullable<ApiAuthorityOpenApiDocument['paths']> = {};
    // More routes than one report page, all schema-present, none evidenced.
    for (let i = 0; i < 120; i += 1) {
      paths[`/v1/acceptance/r${String(i).padStart(3, '0')}`] = {
        get: {
          operationId: `AcceptanceRoute${i}_get`,
          responses: { '200': { description: 'ok' } },
        },
      };
    }
    const report = buildApiAuthorityInventoryReport({
      document: { paths },
      evidence: {
        artifact_digest: digest,
        behavior: [],
        release: [],
        handler_contract_violations: [],
      },
      controllerRouteKeys: null,
      decision: null,
    });
    expect(report.entry_count).toBe(120);
    for (const entry of report.entries) {
      expect(entry.schema_present.current).toBe(true);
      expect(entry.behavior_evidence_current.current).toBe(false);
      expect(entry.release_evidence_current.current).toBe(false);
      expect(entry.admission).toBe('DENIED_NO_SIGNED_DECISION');
    }
    // Paging never exceeds 100 entries and carries the same report digest.
    const page = pageApiAuthorityInventoryReport(report, 1, 500);
    expect(page.entries).toHaveLength(100);
    expect(page.report_digest).toBe(report.report_digest);

    // A violating handler stays non-current even with passing, complete evidence.
    const key = 'GET /v1/acceptance/r000';
    const violated = buildApiAuthorityInventoryReport({
      document: { paths },
      evidence: {
        artifact_digest: digest,
        behavior: [
          { operation_key: key, passed: true, artifact_digest: digest },
        ],
        release: [
          { operation_key: key, chain_complete: true, artifact_digest: digest },
        ],
        handler_contract_violations: [key],
      },
      controllerRouteKeys: null,
      decision: null,
    });
    const entry = violated.entries.find((e) => e.operation_key === key);
    expect(entry?.behavior_evidence_current.reason).toBe(
      'HANDLER_CONTRACT_VIOLATION',
    );
    expect(entry?.release_evidence_current.reason).toBe(
      'HANDLER_CONTRACT_VIOLATION',
    );
    // Changing the evidence changes the digest: the report is content-bound.
    expect(violated.report_digest).not.toBe(report.report_digest);
  });

  it('BP-BLUEPRINT-0381-BFF-AC-001 mutated Origin, Fetch Metadata and CSRF deny unsafe writes before effect and canaries are absent from browser state', async () => {
    const server = app.getHttpServer();
    const responses: request.Response[] = [];
    const urls: string[] = [];
    const send = async (
      method: 'get' | 'post',
      path: string,
      headers: Record<string, string>,
      status: number,
    ) => {
      urls.push(path);
      const call =
        method === 'get'
          ? request(server).get(path)
          : request(server).post(path).send({});
      const result = await call.set(headers).expect(status);
      responses.push(result);
      return result;
    };

    // The safe read and the unsafe write succeed under their contracts.
    await send('get', '/acceptance/read', browserHeaders(), 200);
    await send('post', '/acceptance/write', browserHeaders(), 201);
    expect(effect).toHaveBeenCalledTimes(1);

    // Each signal mutated one at a time denies the write before the effect.
    const mutations: Array<Record<string, string | undefined>> = [
      { Origin: 'https://evil.example' },
      { Origin: undefined },
      { 'Sec-Fetch-Site': 'cross-site' },
      { 'Sec-Fetch-Mode': 'navigate' },
      { 'Sec-Fetch-Dest': 'document' },
      { 'X-BP-CSRF': 'A'.repeat(43) },
      { 'X-BP-CSRF': undefined },
    ];
    for (const mutation of mutations) {
      await send('post', '/acceptance/write', browserHeaders(mutation), 403);
    }
    expect(effect).toHaveBeenCalledTimes(1);

    // Cookie plus Bearer is rejected as ambiguous.
    await send(
      'post',
      '/acceptance/write',
      browserHeaders({ Authorization: 'Bearer native-canary' }),
      403,
    );
    expect(effect).toHaveBeenCalledTimes(1);

    // A same-origin safe read without a browser Origin or CSRF stays permitted.
    await send(
      'get',
      '/acceptance/read',
      browserHeaders({ Origin: undefined, 'X-BP-CSRF': undefined }),
      200,
    );

    // Credential canaries: nothing the browser can observe carries them.
    const surfaces = {
      response_body: responses.map((r) => r.text ?? ''),
      response_header: [
        ...responses.map((r) => JSON.stringify(r.headers)),
        // The only cookie the BFF ever issues carries the opaque handle, not a provider token.
        policy.sessionCookie(handle, new Date(Date.now() + 60_000), new Date()),
      ],
      url: urls,
    };
    expect(sweepApiAuthorityCanaries(surfaces, canaries)).toEqual([]);
    // Control: the sweep does detect a leaked canary, by label only.
    expect(
      sweepApiAuthorityCanaries(
        { response_body: [JSON.stringify(serverHeldCredentials)] },
        canaries,
      ),
    ).toEqual([
      { surface: 'response_body', index: 0, canary: 'provider-access-token' },
      { surface: 'response_body', index: 0, canary: 'provider-refresh-token' },
    ]);
  });

  it('BP-BLUEPRINT-0383-AC-001 cookie plus bearer, spoofed headers and omitted CSRF are rejected before any principal or mutation', async () => {
    const server = app.getHttpServer();
    const rejected: Array<Record<string, string | undefined>> = [
      { Authorization: 'Bearer native-canary' },
      {
        Origin: 'https://evil.example',
        Forwarded: 'host=evil.example;proto=https',
        'X-Forwarded-Host': 'evil.example',
        'X-Forwarded-Proto': 'https',
      },
      {
        Origin: undefined,
        'X-Forwarded-Host': 'portal.brightpath.example',
        Forwarded: 'host=portal.brightpath.example;proto=https',
      },
      { 'X-BP-CSRF': undefined },
    ];
    for (const overrides of rejected) {
      const result = await request(server)
        .post('/acceptance/write')
        .set(browserHeaders(overrides))
        .send({})
        .expect(403);
      // The denial is coarse: it names no signal.
      expect(result.text).not.toMatch(/origin|csrf|forwarded|bearer|cookie/i);
    }
    expect(principalDerived).not.toHaveBeenCalled();
    expect(effect).not.toHaveBeenCalled();

    // Control: the unmodified request derives a principal and runs the effect once.
    await request(server)
      .post('/acceptance/write')
      .set(browserHeaders())
      .send({})
      .expect(201);
    expect(principalDerived).toHaveBeenCalledTimes(1);
    expect(effect).toHaveBeenCalledTimes(1);
  });
});
