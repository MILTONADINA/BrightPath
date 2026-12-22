import { Logger } from '@nestjs/common';

let configurationEnv: NodeJS.ProcessEnv;
beforeEach(() => {
  configurationEnv = { ...process.env };
  Object.assign(process.env, {
    TRUST_PROXY_HOPS: '0',
    API_PUBLIC_URL: 'https://api.example.test',
  });
});
afterEach(() => {
  process.env = configurationEnv;
});
import {
  ACCOUNT_ID,
  EMAIL,
  buildApp,
  call,
  healthy,
  seen,
  type World,
} from './adr007-preprincipal-503.spec-helper';

/**
 * INV-SEC-020 / INV-SEC-082, ADR-007 section 7 (AC-006), review follow-up: the
 * sign-in of an unknown or ambiguous address makes one provider password call
 * against a fixed reserved address. Whatever the provider answers to that call
 * (rejection, throttling, 5xx, a transport failure) the caller must get exactly
 * the status and body a known address gets for the same provider answer, or the
 * provider's behaviour would tell a caller whether an address is an account.
 */
type Row = { id: string };
const LOOKUPS: [string, Row[]][] = [
  ['known', [{ id: ACCOUNT_ID }]],
  ['unknown', []],
  ['ambiguous', [{ id: ACCOUNT_ID }, { id: `${ACCOUNT_ID}-2` }]],
];

const json = (status: number, body: string, headers?: HeadersInit) =>
  new Response(body, { status, headers });

interface Outcome {
  name: string;
  status: number;
  code: string;
  down?: boolean;
  provider?: () => Response;
}
const OUTCOMES: Outcome[] = [
  {
    name: 'unauthorized (400 invalid credentials)',
    status: 401,
    code: 'UNAUTHORIZED',
    provider: () => json(400, '{"error":"invalid_grant"}'),
  },
  {
    name: 'unauthorized (401)',
    status: 401,
    code: 'UNAUTHORIZED',
    provider: () => json(401, '{}'),
  },
  {
    name: 'throttled (HTTP 429)',
    status: 503,
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    provider: () => json(429, '{}', { 'Retry-After': '30' }),
  },
  {
    name: 'throttled (rate-limit error body on 429)',
    status: 503,
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    provider: () =>
      json(
        429,
        '{"code":429,"error_code":"over_request_rate_limit","msg":"Request rate limit reached"}',
      ),
  },
  {
    name: 'throttled (rate-limit error body on 400)',
    status: 401,
    code: 'UNAUTHORIZED',
    provider: () =>
      json(400, '{"error_code":"over_request_rate_limit","msg":"rate limit"}'),
  },
  {
    name: 'unavailable (500)',
    status: 503,
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    provider: () => json(500, '{}'),
  },
  {
    name: 'unavailable (503)',
    status: 503,
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    provider: () => json(503, '{}'),
  },
  {
    name: 'network error',
    status: 503,
    code: 'RELEASE_AUTHORITY_UNAVAILABLE',
    down: true,
  },
];

function worldOf(rows: Row[], outcome: Outcome): World {
  return {
    ...healthy,
    store: 'real',
    provider: outcome.provider,
    providerDown: outcome.down === true,
    email: EMAIL,
    query: (sql) =>
      sql.includes('auth.users')
        ? Promise.resolve(rows)
        : sql.includes('bff_begin_login')
          ? Promise.resolve([{ epoch: 1 }])
          : Promise.resolve([]),
  };
}

async function answer(world: World) {
  const app = await buildApp(world);
  try {
    return await call(app, 'login', world);
  } finally {
    await app.close();
  }
}

describe('sign-in: one provider outcome gives a known, an unknown and an ambiguous address the identical answer', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(OUTCOMES)('$name', async (outcome) => {
    const answers: unknown[] = [];
    for (const [name, rows] of LOOKUPS) {
      const res = await answer(worldOf(rows, outcome));
      expect([name, res.status, res.body?.error?.code]).toEqual([
        name,
        outcome.status,
        outcome.code,
      ]);
      answers.push(seen(res));
    }
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
  });
});
