import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { NativeSessionService } from './native-session.service';

// ADR-012 F18 (threat T11) falsifier, CI-tier row F18:
// "bind, native logout, capability revoke (accepted, rejected, replay),
// device-session revoke and server-observed provider rejection each write
// exactly one append-only audit row with actor class, session id, outcome and
// time. Fail on a missing row, or if any row or log line holds a token, a
// capability or its digest."
//
// The database is a real PGlite built from EVERY committed migration (the
// INV-DATA-012 whole-chain replay); the code is the shipped NativeSessionService
// and WebNativeSessionService. The runner reads supabase/ and scripts/, so this
// is a repository contract test (jest.repo-contract.config.js, gate [84]), not
// part of the backend-only canonical mount.

const BACKEND = join(__dirname, '../..');
const RUNNER = join(__dirname, 'adr012-f18-custody-audit.pglite-runner.cjs');

type Row = {
  id: string;
  tenant_id: string | null;
  user_id: string | null;
  session_id: string | null;
  event: string;
  outcome: string;
  actor_class: string;
  occurred_at: string;
};
type Outcome = {
  value?: Record<string, unknown>;
  error?: string;
  injected?: boolean;
  status?: number | null;
  response?: Record<string, unknown> | null;
};
type State = {
  is_active: boolean;
  ended: boolean;
  consumed: boolean;
  provider_pending: boolean | null;
};
type Scenario = {
  sessionId?: string;
  rows: Row[];
  added: number;
  state: State;
  stateBefore: State;
  stateAfter: State;
  sessions: number;
  [result: string]: unknown;
};
type Observations = {
  fatal?: string;
  migrations: number;
  replayFailures: unknown[];
  scenarios: Record<string, Scenario> & { deviceListed: boolean };
  refusals: Record<
    string,
    { message: string | null; before: number; after: number }
  >;
  allRows: string[];
  columns: string[];
  secrets: string[];
  logLines: string[];
};

const TENANT = '10000000-0000-4000-8000-0000000000f1';
const USER = '20000000-0000-4000-8000-0000000000f1';
const OWNER = '20000000-0000-4000-8000-0000000000f2';

let observed: Observations;
const scenario = (name: string): Scenario => observed.scenarios[name];
const outcomeOf = (s: Scenario, key: string) => s[key] as Outcome;
const only = (rows: Row[], event: string, outcome: string) =>
  rows.filter((row) => row.event === event && row.outcome === outcome);

/** Exactly one row of this event and outcome, carrying every F18 field. */
function expectOneRow(
  rows: Row[],
  event: string,
  outcome: string,
  fields: Partial<Row>,
) {
  const matching = only(rows, event, outcome);
  expect(matching).toHaveLength(1);
  const [row] = matching;
  expect(row).toMatchObject({ event, outcome, ...fields });
  expect(typeof row.actor_class).toBe('string');
  expect(Number.isNaN(Date.parse(row.occurred_at))).toBe(false);
  return row;
}

beforeAll(() => {
  const stdout = execFileSync(process.execPath, [RUNNER], {
    cwd: BACKEND,
    maxBuffer: 64 * 1024 * 1024,
    timeout: 420_000,
  }).toString();
  observed = JSON.parse(stdout) as Observations;
  if (observed.fatal) throw new Error(observed.fatal);
}, 450_000);

describe('ADR-012 F18: every custody event writes exactly one append-only audit row', () => {
  it('runs on a PGlite database built from the whole committed migration chain', () => {
    expect(observed.migrations).toBeGreaterThanOrEqual(684);
    expect(observed.replayFailures).toEqual([]);
  });

  describe('the shipped service the runner drives', () => {
    it('exposes bind, logout and revoke, the three custody operations whose rows are asserted below', () => {
      const proto = NativeSessionService.prototype;
      expect(typeof proto.bind).toBe('function');
      expect(typeof proto.logout).toBe('function');
      expect(typeof proto.revoke).toBe('function');
    });
  });

  describe('bind', () => {
    it('accepted: one BIND row with actor class, session id, tenant, user and time', () => {
      const s = scenario('bindAccepted');
      expect(s.added).toBe(1);
      expectOneRow(s.rows, 'BIND', 'ACCEPTED', {
        actor_class: 'NATIVE_SESSION_HOLDER',
        session_id: s.sessionId,
        tenant_id: TENANT,
        user_id: USER,
      });
    });

    it('a platform actor with no tenant is recorded with no tenant', () => {
      expectOneRow(scenario('bindGlobal').rows, 'BIND', 'ACCEPTED', {
        tenant_id: null,
        user_id: USER,
      });
    });

    it('rejected (terminal session): one REJECTED row, and the typed 401 is unchanged', () => {
      const s = scenario('bindRejected');
      expect(outcomeOf(s, 'refused')).toMatchObject({
        error: 'UnauthorizedException',
        status: 401,
      });
      expect(s.added).toBe(1);
      expectOneRow(s.rows, 'BIND', 'REJECTED', {
        actor_class: 'NATIVE_SESSION_HOLDER',
        tenant_id: TENANT,
        user_id: USER,
      });
    });

    it('a failure after the state change rolls back the session and its row', () => {
      const s = scenario('bindRollback');
      expect(outcomeOf(s, 'failed')).toMatchObject({ injected: true });
      expect(s.added).toBe(0);
      expect(s.sessions).toBe(0);
    });
  });

  describe('native logout', () => {
    it('accepted: one LOGOUT row (cutoff set) and one provider row, after the cutoff committed', () => {
      const s = scenario('logoutAccepted');
      expect(outcomeOf(s, 'done').value).toEqual({
        status: 'REVOKED',
        providerRevocation: 'REVOKED',
      });
      expect(s.added).toBe(2);
      const fields = { tenant_id: TENANT, user_id: USER };
      const cut = expectOneRow(s.rows, 'LOGOUT', 'ACCEPTED', {
        ...fields,
        actor_class: 'NATIVE_SESSION_HOLDER',
      });
      const provider = expectOneRow(s.rows, 'PROVIDER_REVOCATION', 'ACCEPTED', {
        ...fields,
        actor_class: 'IDENTITY_PROVIDER',
      });
      expect(provider.session_id).toBe(cut.session_id);
      expect(s.state).toMatchObject({
        is_active: false,
        consumed: true,
        provider_pending: false,
      });
    });

    it('replayed logout of an ended session: no second LOGOUT row, no second provider row, the same acknowledgement (INV-SEC-088)', () => {
      const s = scenario('logoutReplay');
      expect(outcomeOf(s, 'replayed').value).toEqual({
        status: 'REVOKED',
        providerRevocation: 'REVOKED',
      });
      expect(s.added).toBe(0);
      expect(only(s.rows, 'LOGOUT', 'ACCEPTED')).toHaveLength(1);
      expect(only(s.rows, 'PROVIDER_REVOCATION', 'ACCEPTED')).toHaveLength(1);
      expect(s.state).toMatchObject({
        is_active: false,
        consumed: true,
        provider_pending: false,
      });
    });

    it('rejected (not this caller\u2019s session): one REJECTED row with the presented session id', () => {
      const s = scenario('logoutRejected');
      expect(outcomeOf(s, 'refused')).toMatchObject({
        error: 'UnauthorizedException',
        status: 401,
      });
      expect(s.added).toBe(1);
      expect(s.rows).toHaveLength(1);
      expectOneRow(s.rows, 'LOGOUT', 'REJECTED', {
        tenant_id: TENANT,
        user_id: USER,
      });
    });

    it('a failure after the cutoff rolls back the cutoff and its row', () => {
      const s = scenario('logoutRollback');
      expect(outcomeOf(s, 'failed')).toMatchObject({ injected: true });
      expect(s.added).toBe(0);
      expect(s.state).toMatchObject({ is_active: true, consumed: false });
    });
  });

  describe('server-observed provider rejection', () => {
    it('an explicit provider rejection (401) is one REJECTED provider row; the 503 body is unchanged', () => {
      const s = scenario('providerRejected');
      expect(outcomeOf(s, 'result')).toMatchObject({
        error: 'NativeProviderRejection',
        status: 503,
        response: { status: 'INDETERMINATE', providerRevocation: 'PENDING' },
      });
      expect(s.added).toBe(2);
      expectOneRow(s.rows, 'PROVIDER_REVOCATION', 'REJECTED', {
        actor_class: 'IDENTITY_PROVIDER',
        tenant_id: TENANT,
      });
      expectOneRow(s.rows, 'LOGOUT', 'ACCEPTED', {});
      expect(s.state).toMatchObject({
        is_active: false,
        provider_pending: true,
      });
    });

    it('an indeterminate answer (503) is recorded as INDETERMINATE, never as a rejection', () => {
      const s = scenario('providerIndeterminate');
      expect(outcomeOf(s, 'result')).toMatchObject({
        error: 'ServiceUnavailableException',
        status: 503,
        response: { status: 'INDETERMINATE', providerRevocation: 'PENDING' },
      });
      expect(s.added).toBe(2);
      expectOneRow(s.rows, 'PROVIDER_REVOCATION', 'INDETERMINATE', {});
      expect(only(s.rows, 'PROVIDER_REVOCATION', 'REJECTED')).toHaveLength(0);
    });

    it('a failure after the provider acknowledgement rolls back provider_pending and its row', () => {
      const s = scenario('providerRollback');
      expect(outcomeOf(s, 'failed')).toMatchObject({ injected: true });
      expect(s.added).toBe(1);
      expect(
        s.rows.filter((row) => row.event === 'PROVIDER_REVOCATION'),
      ).toHaveLength(0);
      expect(s.state).toMatchObject({
        is_active: false,
        provider_pending: true,
      });
    });
  });

  describe('capability revoke', () => {
    it('accepted: one ACCEPTED row naming the verified tenant and user', () => {
      const s = scenario('revokeAccepted');
      expect(outcomeOf(s, 'first').value).toEqual({
        status: 'REVOKED',
        providerRevocation: 'PENDING',
      });
      expect(s.added).toBe(1);
      expectOneRow(s.rows, 'CAPABILITY_REVOKE', 'ACCEPTED', {
        actor_class: 'CAPABILITY_PRESENTER',
        tenant_id: TENANT,
        user_id: USER,
      });
      expect(s.state).toMatchObject({ is_active: false, consumed: true });
    });

    it('replay: one REPLAY row, no second ACCEPTED row and no state change', () => {
      const s = scenario('revokeReplay');
      expect(outcomeOf(s, 'replay').value).toEqual({
        status: 'REVOKED',
        providerRevocation: 'PENDING',
      });
      expect(s.added).toBe(1);
      expectOneRow(s.rows, 'CAPABILITY_REVOKE', 'REPLAY', {
        actor_class: 'CAPABILITY_PRESENTER',
      });
      expect(only(s.rows, 'CAPABILITY_REVOKE', 'ACCEPTED')).toHaveLength(1);
      expect(s.stateAfter).toEqual(s.stateBefore);
    });

    it('presented after an administrator already ended the session: a REPLAY row, never a second ACCEPTED ending (INV-SEC-088)', () => {
      const s = scenario('revokeAfterAdminEnd');
      expect(outcomeOf(s, 'presented').value).toEqual({
        status: 'REVOKED',
        providerRevocation: 'PENDING',
      });
      expect(s.added).toBe(1);
      expect(only(s.rows, 'CAPABILITY_REVOKE', 'ACCEPTED')).toHaveLength(0);
      expect(only(s.rows, 'CAPABILITY_REVOKE', 'REPLAY')).toHaveLength(1);
      const endings = s.rows.filter(
        (row) =>
          row.outcome === 'ACCEPTED' &&
          row.event !== 'BIND' &&
          row.event !== 'PROVIDER_REVOCATION',
      );
      expect(endings).toHaveLength(1);
      expect(endings[0].actor_class).toBe('TENANT_ADMINISTRATOR');
      expect(s.state).toMatchObject({ is_active: false, consumed: true });
    });

    it('rejected: one REJECTED row with no tenant and no principal, and the typed 400 is unchanged', () => {
      const s = scenario('revokeRejected');
      expect(outcomeOf(s, 'refused')).toMatchObject({
        error: 'BadRequestException',
        status: 400,
        response: { code: 'NATIVE_REVOCATION_REFUSED' },
      });
      expect(s.added).toBe(1);
      expectOneRow(s.rows, 'CAPABILITY_REVOKE', 'REJECTED', {
        actor_class: 'CAPABILITY_PRESENTER',
        tenant_id: null,
        user_id: null,
      });
      expect(s.state).toMatchObject({ is_active: true, consumed: false });
    });

    it('a failure after the cutoff rolls back the revocation and its row', () => {
      const s = scenario('revokeRollback');
      expect(outcomeOf(s, 'failed')).toMatchObject({ injected: true });
      expect(s.added).toBe(0);
      expect(s.state).toMatchObject({ is_active: true, consumed: false });
    });
  });

  describe('device-session revoke', () => {
    it('accepted: one DEVICE_SESSION_REVOKE row naming the ended device session', () => {
      const s = scenario('deviceAccepted');
      expect(observed.scenarios.deviceListed).toBe(true);
      expect(outcomeOf(s, 'done').value).toEqual({
        status: 'REVOKED',
        current_included: false,
      });
      expect(s.added).toBe(1);
      expectOneRow(s.rows, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', {
        actor_class: 'SESSION_OWNER',
        tenant_id: TENANT,
        user_id: OWNER,
      });
      expect(s.state).toMatchObject({ is_active: false, ended: true });
    });

    it('replay of an already revoked reference writes no row', () => {
      const s = scenario('deviceReplay');
      expect(outcomeOf(s, 'replay').value).toEqual({
        status: 'REVOKED',
        current_included: false,
      });
      expect(s.added).toBe(0);
    });

    it('rejected (unknown reference): one REJECTED row without the reference; the 404 is unchanged', () => {
      const s = scenario('deviceRejected');
      expect(outcomeOf(s, 'refused')).toMatchObject({
        status: 404,
        response: { code: 'AUTH.SESSION.REF_NOT_FOUND' },
      });
      expect(s.added).toBe(1);
      expectOneRow(s.rows, 'DEVICE_SESSION_REVOKE', 'REJECTED', {
        actor_class: 'SESSION_OWNER',
        tenant_id: TENANT,
        user_id: OWNER,
        session_id: null,
      });
    });

    it('a failure after the device update rolls back the update and its row', () => {
      const s = scenario('deviceRollback');
      expect(outcomeOf(s, 'failed')).toMatchObject({ injected: true });
      expect(s.added).toBe(0);
      expect(s.state).toMatchObject({ is_active: true, ended: false });
    });

    it('a portal-only device row (no native bind) is ended with no custody row (INV-SEC-088, row 78 part 3)', () => {
      const s = scenario('devicePortalOnly');
      expect(outcomeOf(s, 'done').value).toEqual({
        status: 'REVOKED',
        current_included: false,
      });
      expect(s.added).toBe(0);
      expect(s.rows).toEqual([]);
      expect(s.state).toMatchObject({ is_active: false, ended: true });
    });

    // Pins the behaviour as built; it does not decide it. ADR-012 F18 asks for
    // a session id on each row, Amendment A1 only says a rejected revoke must
    // not echo the capability, and neither says what a REJECTED row records
    // when the presented reference resolves to no session. See
    // docs/evidence/native/adr-012-f18-followups-20261128.md section 3.
    it('OPEN QUESTION (not decided by ADR-012 F18 or Amendment A1): a device revoke REJECTED for an unresolvable reference is recorded with session_id NULL', () => {
      const s = scenario('deviceRejected');
      expect(s.rows).toHaveLength(1);
      expect(s.rows[0]).toMatchObject({
        event: 'DEVICE_SESSION_REVOKE',
        outcome: 'REJECTED',
        session_id: null,
      });
    });
  });

  // Independent verifier, 2026-11-28. ADR-012 7.5 and Amendment A1 name
  // "admin or user device-session revoke"; these existing routes end the same
  // user_sessions row native bind writes, so each must leave one row.
  describe('admin and self-service device-session revoke (security console routes)', () => {
    it.each([
      ['adminDeviceRevoke', 'POST security/sessions/:userId/delete'],
      ['selfDeviceRevoke', 'DELETE security/sessions/:sessionId'],
    ])(
      '%s (%s) ends the native-bound session and writes one DEVICE_SESSION_REVOKE row',
      (name) => {
        const s = scenario(name);
        expect(outcomeOf(s, 'done').error).toBeNull();
        expect(s.state).toMatchObject({ is_active: false, ended: true });
        expect(s.added).toBe(1);
        expect(s.rows).toHaveLength(1);
      },
    );
  });

  // 2026-11-28 follow-up: the cases the verification listed. Every end of a
  // native-bound session writes exactly one custody row in the transaction of
  // the end, naming who acted; nothing else writes one.
  describe('every end of a native-bound session outside the native routes (F18 follow-up)', () => {
    type Part = { state: State; rows: Row[] };
    type ActorCheck = { message: string | null; added: number };
    const bulk = (name: string) => {
      const s = scenario(name);
      return {
        keep: s.keep as boolean,
        actor: s.actor as string,
        user: s.user as string,
        done: s.done as { error: string | null },
        added: s.added,
        kept: s.kept as Part,
        other: s.other as Part,
        portal: s.portal as Part,
      };
    };

    it.each([
      ['adminDeviceRevoke', 'TENANT_ADMINISTRATOR'],
      ['selfDeviceRevoke', 'SESSION_OWNER'],
    ])(
      '%s row: ACCEPTED, actor %s, the session own tenant and user',
      (name, actor) => {
        const [row] = scenario(name).rows;
        expectOneRow([row], 'DEVICE_SESSION_REVOKE', 'ACCEPTED', {
          actor_class: actor,
          tenant_id: TENANT,
          user_id: USER,
        });
        expect(typeof row.session_id).toBe('string');
      },
    );

    it.each(['adminDeviceRevoke', 'selfDeviceRevoke'])(
      '%s a second time on the ended session writes no row',
      (name) => {
        const s = scenario(`${name}Replay`);
        expect(outcomeOf(s, 'again').error).toBeNull();
        expect(s.added).toBe(0);
        expect(s.state).toMatchObject({ is_active: false, ended: true });
      },
    );

    it.each(['adminDeviceRevoke', 'selfDeviceRevoke'])(
      '%s: a failure right after the custody row rolls back the end and the row (BP-AUDIT-ATOMICITY-001)',
      (name) => {
        const s = scenario(`${name}Rollback`);
        expect(outcomeOf(s, 'failed')).toMatchObject({ injected: true });
        expect(s.added).toBe(0);
        expect(s.state).toMatchObject({ is_active: true, ended: false });
      },
    );

    it.each(['adminDeviceRevoke', 'selfDeviceRevoke'])(
      '%s of a portal-only session (no native bind) ends it and writes no custody row',
      (name) => {
        const s = scenario(`${name}PortalOnly`);
        expect(outcomeOf(s, 'done').error).toBeNull();
        expect(s.added).toBe(0);
        expect(s.state).toMatchObject({ is_active: false, ended: true });
      },
    );

    it.each([
      'selfTerminateOthers',
      'adminTerminateOthers',
      'selfTerminateOthersByToken',
      'selfTerminateAll',
      'adminSignOutAll',
    ])(
      '%s: one row per ended native-bound session, with its actor class',
      (name) => {
        const s = bulk(name);
        expect(s.done.error).toBeNull();
        expect(s.added).toBe(s.keep ? 1 : 2);
        expect(s.other.state).toMatchObject({ is_active: false, ended: true });
        expectOneRow(s.other.rows, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', {
          actor_class: s.actor,
          tenant_id: TENANT,
          user_id: s.user,
        });
        if (s.keep) {
          expect(s.kept.state).toMatchObject({ is_active: true, ended: false });
          expect(s.kept.rows).toEqual([]);
        } else {
          expectOneRow(s.kept.rows, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', {
            actor_class: s.actor,
          });
        }
        expect(s.portal.state).toMatchObject({ is_active: false, ended: true });
        expect(s.portal.rows).toEqual([]);
      },
    );

    it.each([
      ['adminBind', 'native_session_custody_events_admin_actor_check'],
      ['policyRejected', 'native_session_custody_events_admin_actor_check'],
      ['unknownActor', 'native_session_custody_events_actor_check'],
    ])(
      'the actor set stays closed: %s is refused by %s',
      (name, constraint) => {
        const checks = (
          observed as Observations & {
            actorChecks: Record<string, ActorCheck>;
          }
        ).actorChecks;
        expect(checks[name].message).toContain(constraint);
        expect(checks[name].added).toBe(0);
      },
    );
  });

  describe('deleting the identity (INV-SEC-088, row 78 part 1)', () => {
    it('writes one SERVER_POLICY row for the native-bound session, before the cascade removes it', () => {
      const s = scenario('identityDelete');
      expect(s.sessions).toBe(0);
      expect(s.added).toBe(1);
      expectOneRow(s.rows, 'DEVICE_SESSION_REVOKE', 'ACCEPTED', {
        actor_class: 'SERVER_POLICY',
        tenant_id: TENANT,
      });
    });

    it('writes nothing for a portal-only session of the same identity', () => {
      expect(scenario('identityDelete').portalRows).toEqual([]);
    });

    it('writes no second row for a session that already ended by logout', () => {
      const s = scenario('identityDeleteEnded');
      expect(s.sessions).toBe(0);
      expect(s.added).toBe(0);
    });

    it('a failure after the delete rolls back the delete and its row', () => {
      const s = scenario('identityDeleteRollback');
      expect(outcomeOf(s, 'failed')).toMatchObject({ injected: true });
      expect(s.added).toBe(0);
      expect(s.sessions).toBe(1);
      expect(s.state).toMatchObject({ is_active: true, ended: false });
    });
  });

  describe('append-only', () => {
    it.each(['update', 'delete', 'truncate'])(
      '%s of custody rows is refused and changes nothing',
      (operation) => {
        const refusal = observed.refusals[operation];
        expect(refusal.message).toContain(
          'native_session_custody_events.append_only',
        );
        expect(refusal.before).toBeGreaterThan(0);
        expect(refusal.after).toBe(refusal.before);
      },
    );
  });

  describe('no row and no log line holds a token, a capability or its digest', () => {
    const JWT = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/;
    const CAPABILITY =
      /(global|[0-9a-f-]{36})\.[0-9a-f-]{36}\.[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}/i;
    const DIGEST = /\b[0-9a-f]{64}\b/i;
    const BEARER = /bearer\s/i;

    it('the table has no column that could hold one', () => {
      expect(observed.columns).toEqual([
        'id',
        'tenant_id',
        'user_id',
        'session_id',
        'event',
        'outcome',
        'actor_class',
        'occurred_at',
      ]);
    });

    it('the scan inputs are real: rows, captured log lines and the secrets used', () => {
      expect(observed.allRows.length).toBeGreaterThanOrEqual(20);
      expect(
        observed.logLines.some((line) =>
          line.includes('did not resolve in caller scope'),
        ),
      ).toBe(true);
      // Access token, every issued capability and digest, the forged one, refs.
      expect(observed.secrets.length).toBeGreaterThanOrEqual(10);
      expect(observed.secrets.some((secret) => JWT.test(secret))).toBe(true);
      expect(observed.secrets.some((secret) => CAPABILITY.test(secret))).toBe(
        true,
      );
    });

    // Independent verifier, 2026-11-28: shapes beyond the exact fixtures.
    const JWT_SHAPED =
      /[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/;
    const CAPABILITY_SECRET =
      /(^|[^A-Za-z0-9_-])[A-Za-z0-9_-]{43}([^A-Za-z0-9_-]|$)/;
    const LONG_HEX = /[0-9a-f]{32,}/i;
    const CREDENTIAL_WORD =
      /(access|refresh)[_-]?token|password|authorization|cookie|capability_hash|session_token/i;

    it('the verifier shapes match the real fixtures they stand for', () => {
      const capability = observed.secrets.find((secret) =>
        CAPABILITY.test(secret),
      );
      expect(capability).toBeDefined();
      expect(CAPABILITY_SECRET.test(` ${capability?.split('.')[3]} `)).toBe(
        true,
      );
      expect(observed.secrets.some((secret) => JWT_SHAPED.test(secret))).toBe(
        true,
      );
      expect(observed.secrets.some((secret) => LONG_HEX.test(secret))).toBe(
        true,
      );
    });

    it('no row or log line holds a JWT-shaped, capability-shaped, long-hex or credential-named value', () => {
      const texts = [...observed.allRows, ...observed.logLines];
      const leaks = texts.filter(
        (text) =>
          JWT_SHAPED.test(text) ||
          CAPABILITY_SECRET.test(text) ||
          LONG_HEX.test(text) ||
          CREDENTIAL_WORD.test(text),
      );
      expect(leaks).toEqual([]);
    });

    it('every written row and every log line of these paths is clean', () => {
      const texts = [...observed.allRows, ...observed.logLines];
      const leaks = texts.filter(
        (text) =>
          JWT.test(text) ||
          CAPABILITY.test(text) ||
          DIGEST.test(text) ||
          BEARER.test(text) ||
          observed.secrets.some((secret) => text.includes(secret)),
      );
      expect(leaks).toEqual([]);
    });
  });
});
