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
  PASSWORD,
  buildApp,
  call,
  healthy,
  seen,
  type World,
} from './adr007-preprincipal-503.spec-helper';
import type { BudgetCharge } from '../auth-ceremonies/auth-abuse-budget.service';
import { ACCOUNT_PROBE_EMAIL } from './bff-account-probe.helper';

/**
 * Review F2 (medium), INV-SEC-020 (a failed primary authentication is one
 * stable outcome whatever the identifier is), INV-SEC-082 ("either every
 * refusal performs the same fixed-cost work ..."), ADR-007 section 7 and
 * RELEASE-AUTH-AC-006 (every 503 of the three routes is the one registered
 * refusal): while a dependency used after the address lookup is unavailable,
 * a known address answered 503 and an unknown or ambiguous one 401, so the
 * outage told a caller whether an address is an account.
 *
 * Real: the intake gate, credential-channel guard, controller, lifecycle,
 * BffSessionStore (over a $queryRaw double), BffProviderExchange (over a
 * fetch double) and the shipped exception filter.
 */
type Row = { id: string };
const known: Row[] = [{ id: ACCOUNT_ID }];
const LOOKUPS: [string, Row[]][] = [
  ['known', known],
  ['unknown', []],
  ['ambiguous (2 rows)', [{ id: ACCOUNT_ID }, { id: `${ACCOUNT_ID}-2` }]],
];
/** A provider that rejects every credential, as the real one does. */
const rejects = (): Response => new Response('{}', { status: 400 });
const storeDown = (sql: string): Promise<unknown> | undefined =>
  sql.includes('auth.users')
    ? undefined
    : Promise.reject(new Error(`connection refused ${EMAIL} ${ACCOUNT_ID}`));

function worldOf(
  rows: Row[],
  mode: 'provider-down' | 'store-down' | 'both-up',
  log?: string[],
): World {
  const base: World = {
    ...healthy,
    store: 'real',
    provider: rejects,
    providerLog: log,
    providerDown: mode === 'provider-down',
    query: (sql) =>
      sql.includes('auth.users')
        ? Promise.resolve(rows)
        : mode === 'store-down'
          ? (storeDown(sql) ?? Promise.resolve([]))
          : sql.includes('bff_begin_login')
            ? Promise.resolve([{ epoch: 1 }])
            : Promise.resolve([]),
  };
  return base;
}

async function answer(world: World) {
  const app = await buildApp(world);
  try {
    return await call(app, 'login', world);
  } finally {
    await app.close();
  }
}

describe('ADR-007 AC-006 / INV-SEC-020: an outage after the lookup does not tell a caller which address is an account (review F2)', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(['provider-down', 'store-down'] as const)(
    '%s: known, unknown and ambiguous addresses all answer the registered 503',
    async (mode) => {
      const seenBy: unknown[] = [];
      for (const [name, rows] of LOOKUPS) {
        const res = await answer(worldOf(rows, mode));
        expect([name, res.status, res.body?.error?.code]).toEqual([
          name,
          503,
          'RELEASE_AUTHORITY_UNAVAILABLE',
        ]);
        seenBy.push(seen(res));
      }
      expect(seenBy[1]).toEqual(seenBy[0]);
      expect(seenBy[2]).toEqual(seenBy[0]);
    },
  );

  it('both dependencies up and the password wrong: 401 for known, unknown and ambiguous alike', async () => {
    const seenBy: unknown[] = [];
    for (const [name, rows] of LOOKUPS) {
      const res = await answer(worldOf(rows, 'both-up'));
      expect([name, res.status]).toEqual([name, 401]);
      seenBy.push(seen(res));
    }
    expect(seenBy[1]).toEqual(seenBy[0]);
    expect(seenBy[2]).toEqual(seenBy[0]);
  });

  it('an unknown address makes exactly the provider call a known one makes, against one fixed reserved address', async () => {
    const knownLog: string[] = [];
    const unknownLog: string[] = [];
    const submitted = 'someone.else@school.example';
    await answer({ ...worldOf(known, 'both-up', knownLog), email: submitted });
    await answer({ ...worldOf([], 'both-up', unknownLog), email: submitted });
    expect(knownLog).toHaveLength(1);
    expect(unknownLog).toHaveLength(1);
    expect(JSON.parse(knownLog[0]).email).toBe(submitted);
    expect(JSON.parse(unknownLog[0]).email).toBe(ACCOUNT_PROBE_EMAIL);
    expect(ACCOUNT_PROBE_EMAIL).toMatch(/@[a-z0-9.-]*\.invalid$/);
    expect(unknownLog[0]).not.toContain(submitted);
    expect(unknownLog[0]).not.toContain(PASSWORD);
  });

  it('the fixed address and the submitted address are never written to a log or a query', async () => {
    const lines: string[] = [];
    jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation((...a: unknown[]) => void lines.push(a.join(' ')));
    const submitted = 'nobody.here@school.example';
    const queries: string[] = [];
    const world = worldOf([], 'provider-down');
    const inner = world.query;
    world.query = (sql, values) => {
      queries.push(JSON.stringify([sql, values]));
      return inner(sql, values);
    };
    const res = await answer({ ...world, email: submitted });
    expect(res.status).toBe(503);
    const written = [...lines, ...queries, JSON.stringify(res.body)].join('\n');
    expect(written).not.toContain(ACCOUNT_PROBE_EMAIL);
    expect(written).not.toContain('brightpath-probe');
    expect(written).not.toContain(PASSWORD);
    // The submitted address is the lookup's own bound value and nowhere else.
    const elsewhere = [
      ...lines,
      ...queries.filter((q) => !q.includes('auth.users')),
      JSON.stringify(res.body),
    ].join('\n');
    expect(elsewhere).not.toContain(submitted);
  });

  it('a success of the provider for the reserved address is impossible by construction: it is an unavailability with its own log token', async () => {
    const lines: string[] = [];
    jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation((...a: unknown[]) => void lines.push(a.join(' ')));
    const world: World = {
      ...worldOf([], 'both-up'),
      provider: () =>
        new Response(
          JSON.stringify({
            token_type: 'bearer',
            access_token: 'a',
            refresh_token: 'r',
          }),
          { status: 200 },
        ),
    };
    const res = await answer(world);
    expect(res.status).toBe(503);
    expect(res.body?.error?.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(lines).toContain(
      'preprincipal_unavailable cause=identity_provider_probe_succeeded',
    );
  });
});

describe('the login budgets are charged identically for a known and an unknown address (review F2)', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('same scopes, limits and windows; the subject is only the submitted address, never the lookup result', async () => {
    const submitted = 'same.address@school.example';
    const charged: Record<string, BudgetCharge[]> = {};
    for (const [name, rows] of LOOKUPS) {
      const log: BudgetCharge[][] = [];
      await answer({
        ...worldOf(rows, 'both-up'),
        email: submitted,
        budgetCharges: log,
      });
      expect([name, log.length]).toEqual([name, 1]);
      charged[name] = log[0];
    }
    expect(charged.known).toHaveLength(4);
    expect(charged.unknown).toEqual(charged.known);
    expect(charged['ambiguous (2 rows)']).toEqual(charged.known);
  });
});
