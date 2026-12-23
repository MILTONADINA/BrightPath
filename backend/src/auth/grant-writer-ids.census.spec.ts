import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { HttpException, Logger } from '@nestjs/common';
import { ApproverGrantsLifecycle } from '../approver-grants/approver-grants-lifecycle.helper';
import { approverOperation } from '../approver-grants/approver-families';
import {
  ADMIN,
  END,
  FAMILY,
  NOW,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { asPrisma, asTx } from '../common/testing/prisma-double.spec-helper';
import * as helpers from './principal-capabilities.helper';
import { PrincipalCapabilitiesService } from './principal-capabilities.service';
import { issueGrantIn } from './principal-grant-issue.helper';
import { PrincipalGrantTransitionsService } from './principal-grant-transitions.service';
import { createPrismaGrantStore } from './principal-grant.store';
import {
  issueRoleGrant,
  writeRoleGrant,
} from './role-grants/role-grant-issue.helper';
import { lockSchoolGrants } from './role-grants/role-grant-rules.helper';

/**
 * feature-30 FR-034: the database compares a uuid whatever its letter case, a
 * comparison or a lock key in code does not. This walks every grant writer and
 * every tenant, school and person id it takes, in three spellings, and asks for
 * the same locks and the same refusal as for the canonical spelling. The
 * censuses at the end fail when a writer or an id field is not in the table.
 */

/** Ids with hex letters, so that the spellings differ. */
const LETTERED: Record<string, string> = {
  [TENANT]: 'abcdefab-cdef-4abc-8def-abcdefabcdef',
  [SCHOOL]: 'bcdefabc-defa-4bcd-9efa-bcdefabcdefa',
  [ADMIN]: 'cdefabcd-efab-4cde-afab-cdefabcdefab',
  [PERSON]: 'defabcde-fabc-4def-babc-defabcdefabc',
};
const T = LETTERED[TENANT];
const S = LETTERED[SCHOOL];
const A = LETTERED[ADMIN];
const P = LETTERED[PERSON];

const SPELLINGS = {
  lower: (id: string) => id,
  upper: (id: string) => id.toUpperCase(),
  mixed: (id: string) =>
    [...id].map((c, i) => (i % 2 ? c.toUpperCase() : c)).join(''),
};
type Spelling = keyof typeof SPELLINGS;
type Spell = (field: string, id: string) => string;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A copy with the fixture ids relabelled and any uuid lowered, as a uuid
 * column stores and matches it. */
function asColumns(value: unknown): unknown {
  if (typeof value === 'string') {
    const id = LETTERED[value] ?? value;
    return UUID.test(id) ? id.toLowerCase() : value;
  }
  if (Array.isArray(value)) return value.map(asColumns);
  if (!value || typeof value !== 'object' || value instanceof Date)
    return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, part]) => [key, asColumns(part)]),
  );
}

/** The approver double, matching and storing uuids as Postgres does. */
function database() {
  const w = world();
  for (const table of Object.values(w.db)) {
    if (!('findMany' in table)) continue;
    for (const row of table.rows) Object.assign(row, asColumns(row));
    for (const query of [table.findMany, table.findFirst, table.create]) {
      const inner = query.getMockImplementation();
      if (!inner) throw new Error('the double has no implementation to wrap');
      query.mockImplementation((args) =>
        Reflect.apply(inner, table, [asColumns(args)]),
      );
    }
  }
  // A successful issue records its delivery.
  Object.assign(w.db, {
    access_grant_deliveries: {
      create: async () => ({ id: randomUUID() }),
      updateMany: async () => ({ count: 1 }),
    },
  });
  return w;
}
type World = ReturnType<typeof database>;

const APPROVER = approverOperation(FAMILY);
const HELD = 'access.grant.revoke';
const pair = (w: World, one: string, other: string) =>
  w.db.access_duty_conflicts.rows.push({
    id: randomUUID(),
    tenant_id: T,
    organization_id: S,
    operation_a: one,
    operation_b: other,
  });
const holds = (w: World, operations: string[], extra: object = {}) =>
  w.seed({
    tenant_id: T,
    organization_id: S,
    principal_id: P,
    granted_by: A,
    role: null,
    operations,
    ...extra,
  });
/** The administrator may also delegate, for the generic grant routes. */
const delegates = (w: World) =>
  w.seed({
    tenant_id: T,
    organization_id: S,
    principal_id: A,
    role: null,
    delegable: true,
    operations: [
      'access.grant.issue',
      'access.grant.revoke',
      'access.grant.reinstate',
      'access.grant.narrow',
    ],
  });
const services = (w: World) => {
  const grants = new PrincipalCapabilitiesService(w.prisma, {
    channel: 'test',
    notifyGrantIssued: async () => undefined,
  });
  return { grants, transitions: new PrincipalGrantTransitionsService(grants) };
};
const stampAt = async (w: World) =>
  (
    await services(w).grants.delegableSet(
      { tenantId: T, principalId: A, impersonated: false, mfaVerified: true },
      'SCHOOL',
      S,
    )
  ).authorityStamp;
const caller = (tenantId: string, principalId: string) => ({
  tenantId,
  principalId,
  impersonated: false,
  mfaVerified: true,
});

interface Writer {
  /** field name as the writer's input declares it -> the fixture id it takes. */
  readonly ids: Readonly<Record<string, string>>;
  readonly seed: (w: World) => void;
  readonly run: (w: World, spell: Spell) => Promise<unknown>;
  /** The person given the duty, sent as the caller's own id. */
  readonly self?: (w: World, spell: Spell) => Promise<unknown>;
  readonly refusal: string;
  readonly selfRefusal?: string;
}

const roleWrite = (w: World, spell: Spell, principal = P) =>
  writeRoleGrant(asTx(w.db), {
    tenantId: spell('tenantId', T),
    organizationId: spell('organizationId', S),
    principalId: spell('principalId', principal),
    role: 'finance_approver',
    grantedBy: spell('grantedBy', A),
    effectiveFrom: NOW,
    effectiveTo: null,
    intentId: randomUUID(),
    digest: 'digest-0002',
    now: NOW,
    auditAction: 'access.role_grant.issued',
  });
const roleRoute = (w: World, spell: Spell, principal = P) =>
  issueRoleGrant(
    asPrisma(w.db),
    {
      tenantId: spell('actor.tenantId', T),
      principalId: spell('actor.principalId', A),
      impersonated: false,
    },
    {
      intent_id: randomUUID(),
      tenant_id: spell('tenant_id', T),
      organization_id: spell('organization_id', S),
      principal_id: spell('principal_id', principal),
      role: 'finance_approver',
    },
    NOW,
  );
const naming = (w: World, spell: Spell, person = P) =>
  new ApproverGrantsLifecycle(w.prisma).issue(
    caller(spell('actor.tenantId', T), spell('actor.principalId', A)),
    {
      organizationId: spell('organizationId', S),
      family: FAMILY,
      personId: spell('personId', person),
      intentId: randomUUID(),
      effectiveFrom: NOW,
      effectiveTo: END,
      reason: 'School appointment recorded',
    },
  );
const body = async (w: World, spell: Spell, principal: string) => ({
  intent_id: randomUUID(),
  principal_id: spell('principal_id', principal),
  scope_kind: 'SCHOOL' as const,
  organization_id: spell('organization_id', S),
  operations: [HELD],
  mfa_condition: 'NONE' as const,
  grantor_authority_stamp: await stampAt(w),
});
const issueRoute = async (w: World, spell: Spell, principal = P) =>
  services(w).grants.issue(
    caller(spell('actor.tenantId', T), spell('actor.principalId', A)),
    await body(w, spell, principal),
  );
const issueBody = async (w: World, spell: Spell, principal = P) => {
  const dto = await body(w, spell, principal);
  return issueGrantIn(
    services(w).grants,
    createPrismaGrantStore(w.tx),
    caller(spell('actor.tenantId', T), spell('actor.principalId', A)),
    dto,
    {
      scope_kind: 'SCHOOL',
      organization_id: dto.organization_id,
      operations: [HELD],
      purposes: [],
      forbidden_purposes: [],
      mfa_condition: 'NONE',
      delegable: false,
      effective_from: NOW,
      effective_to: null,
    },
    'digest-0003',
    NOW,
  );
};

const endedId = 'efabcdef-abcd-4efa-8bcd-efabcdefabcd';
/** Puts back (or narrows) a grant of `owner`, asked by `spell`ed actor. */
const transition = async (
  w: World,
  spell: Spell,
  kind: 'reinstate' | 'narrow',
  actorId = A,
) => {
  const dto = {
    intent_id: randomUUID(),
    expected_version: 1,
    grantor_authority_stamp: await stampAt(w),
  };
  const asked = caller(
    spell('actor.tenantId', T),
    spell('actor.principalId', actorId),
  );
  const { transitions } = services(w);
  return kind === 'reinstate'
    ? transitions.reinstate(asked, endedId, dto)
    : transitions.narrow(asked, endedId, { ...dto, operations: [HELD] });
};
const ended = (w: World, owner: string, status: string) =>
  holds(w, [HELD], { id: endedId, principal_id: owner, status });

const nominationAndPair = (operation: string) => (w: World) => {
  holds(w, [APPROVER], { effective_to: END });
  pair(w, operation, APPROVER);
};
const ROLE_FIELDS = {
  tenantId: T,
  organizationId: S,
  principalId: P,
  grantedBy: A,
};
const ACTOR = { 'actor.tenantId': T, 'actor.principalId': A };
const BODY_FIELDS = { ...ACTOR, principal_id: P, organization_id: S };

const WRITERS: Record<string, Writer> = {
  writeRoleGrant: {
    ids: ROLE_FIELDS,
    seed: nominationAndPair('BP-FIN-CORRECTION-001:APPROVE'),
    run: (w, spell) => roleWrite(w, spell),
    self: (w, spell) => roleWrite(w, spell, A),
    refusal: 'ACCESS.GRANT.DUTY_CONFLICT',
    selfRefusal: 'ACCESS.GRANT.SELF_ESCALATION',
  },
  issueRoleGrant: {
    ids: { ...BODY_FIELDS, tenant_id: T },
    seed: nominationAndPair('BP-FIN-CORRECTION-001:APPROVE'),
    run: (w, spell) => roleRoute(w, spell),
    self: (w, spell) => roleRoute(w, spell, A),
    refusal: 'ACCESS.GRANT.DUTY_CONFLICT',
    selfRefusal: 'ACCESS.GRANT.SELF_ESCALATION',
  },
  naming: {
    ids: { ...ACTOR, organizationId: S, personId: P },
    seed: (w) => {
      holds(w, [HELD]);
      pair(w, APPROVER, HELD);
    },
    run: (w, spell) => naming(w, spell),
    self: (w, spell) => naming(w, spell, A),
    refusal: 'ACCESS.GRANT.DUTY_CONFLICT',
    selfRefusal: 'APPROVER_SELF_NAMING',
  },
  issueGrant: {
    ids: BODY_FIELDS,
    seed: (w) => {
      delegates(w);
      nominationAndPair(HELD)(w);
    },
    run: (w, spell) => issueRoute(w, spell),
    self: (w, spell) => issueRoute(w, spell, A),
    refusal: 'ACCESS.GRANT.DUTY_CONFLICT',
    selfRefusal: 'ACCESS.GRANT.SELF_ESCALATION',
  },
  issueGrantIn: {
    ids: BODY_FIELDS,
    seed: (w) => {
      delegates(w);
      nominationAndPair(HELD)(w);
    },
    run: (w, spell) => issueBody(w, spell),
    self: (w, spell) => issueBody(w, spell, A),
    refusal: 'ACCESS.GRANT.DUTY_CONFLICT',
    selfRefusal: 'ACCESS.GRANT.SELF_ESCALATION',
  },
  reinstate: {
    ids: ACTOR,
    seed: (w) => {
      delegates(w);
      nominationAndPair(HELD)(w);
      ended(w, P, 'REVOKED');
    },
    run: (w, spell) => transition(w, spell, 'reinstate'),
    self: (w, spell) => {
      w.db.access_grants.rows.filter((r) => r.id === endedId)[0].principal_id =
        A;
      return transition(w, spell, 'reinstate');
    },
    refusal: 'ACCESS.GRANT.DUTY_CONFLICT',
    selfRefusal: 'ACCESS.GRANT.SELF_ESCALATION',
  },
  narrow: {
    ids: ACTOR,
    seed: (w) => {
      delegates(w);
      ended(w, A, 'ACTIVE');
    },
    // Narrowing gives no new duty; what it refuses is one's own grant.
    run: (w, spell) => transition(w, spell, 'narrow'),
    refusal: 'ACCESS.GRANT.SELF_ESCALATION',
  },
};

interface Outcome {
  refusal: string;
  locks: string[];
}
async function outcome(
  writer: Writer,
  act: NonNullable<Writer['self']>,
  field: string | null,
  spelling: Spelling,
): Promise<Outcome> {
  const w = database();
  writer.seed(w);
  let refusal = 'ADMITTED';
  try {
    await act(w, (name, id) =>
      field === null || field === name ? SPELLINGS[spelling](id) : id,
    );
  } catch (error) {
    refusal =
      error instanceof HttpException
        ? String(Reflect.get(Object(error.getResponse()), 'code'))
        : String(error);
  }
  const locks = JSON.stringify(w.db.$executeRaw.mock.calls).match(
    /access-[a-z-]+:[0-9a-fA-F:-]+/g,
  );
  return { refusal, locks: locks ?? [] };
}
const canonical = (writer: Writer, act: NonNullable<Writer['self']>) =>
  outcome(writer, act, null, 'lower');

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

const cases = Object.entries(WRITERS).flatMap(([name, writer]) =>
  Object.keys(writer.ids).flatMap((field) =>
    (['upper', 'mixed', 'lower'] as const).map(
      (spelling) => [name, field, spelling] as const,
    ),
  ),
);

describe('every grant writer, every id, every letter case (FR-034)', () => {
  it.each(Object.keys(WRITERS))(
    '%s refuses the canonical spelling for the reason under test',
    async (name) => {
      const writer = WRITERS[name];
      const seen = await canonical(writer, writer.run);
      expect(seen.refusal).toBe(writer.refusal);
      if (writer.selfRefusal) expect(seen.locks.length).toBeGreaterThan(0);
      for (const lock of seen.locks) expect(lock).toBe(lock.toLowerCase());
    },
  );

  it.each(cases)(
    '%s: %s in %s case takes the same locks and refusal',
    async (name, field, spelling) => {
      const writer = WRITERS[name];
      expect(await outcome(writer, writer.run, field, spelling)).toEqual(
        await canonical(writer, writer.run),
      );
    },
  );

  const selfCases = cases.filter(
    ([name, field]) =>
      WRITERS[name].self &&
      ['actor.principalId', 'principalId', 'principal_id', 'personId'].some(
        (person) => person === field,
      ),
  );

  it.each(selfCases)(
    '%s refuses one asking for themselves with %s in %s case',
    async (name, field, spelling) => {
      const writer = WRITERS[name];
      const act = writer.self ?? writer.run;
      const seen = await outcome(writer, act, field, spelling);
      expect(seen.refusal).toBe(writer.selfRefusal);
      expect(seen).toEqual(await canonical(writer, act));
    },
  );
});

describe('one person, one live grant (FR-034)', () => {
  it('adds no key to a request that sent no school, so a retry still matches', async () => {
    const w = database();
    const { grants } = services(w);
    const digested = jest.spyOn(helpers, 'requestDigest');
    const sent = {
      intent_id: randomUUID(),
      principal_id: P.toUpperCase(),
      scope_kind: 'TENANT' as const,
      operations: ['access.tenant_grant.revoke'],
      mfa_condition: 'NONE' as const,
      grantor_authority_stamp: 'stale',
    };
    await grants.issue(caller(T, A), sent).catch(() => undefined);
    expect(digested).toHaveBeenCalledWith({ ...sent, principal_id: P });
    expect(Object.keys(Object(digested.mock.calls[0][0]))).toEqual(
      Object.keys(sent),
    );
    digested.mockRestore();
  });

  it('refuses the same grant asked again with the person id in capitals', async () => {
    const w = database();
    delegates(w);
    await issueRoute(w, (_field, id) => id);
    await expect(
      issueRoute(w, (field, id) =>
        field === 'principal_id' ? id.toUpperCase() : id,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS.GRANT.DUPLICATE' });
  });
});

// The revocation path takes this lock with ids it has not respelled.
describe('the school grant lock (FR-034)', () => {
  it('is one key for one school, however its ids are spelled', async () => {
    const w = database();
    await lockSchoolGrants(asTx(w.db), T, S);
    await lockSchoolGrants(asTx(w.db), T.toUpperCase(), S.toUpperCase());
    const [canonicalKey, spelled] = w.db.$executeRaw.mock.calls;
    expect(spelled).toEqual(canonicalKey);
  });
});

const SRC = join(__dirname, '..');
const source = (file: string) => readFileSync(join(SRC, file), 'utf8');

/** Every product file that writes or changes a row of access_grants. */
const WRITES =
  /\baccess_grants\s*\.\s*(?:create|createMany|upsert|update|updateMany)\(|\.createGrant\(|\b(?:writeRoleGrant|issueGrantIn|applyReinstatement|applyNarrowing)\(/;

/** file -> the table entry that walks it, or why no entry has to. */
const FILES: Record<string, string> = {
  'approver-grants/approver-grants-lifecycle.helper.ts': 'naming',
  'approver-grants/approver-grants-store.helper.ts': 'naming',
  'auth/principal-capabilities.service.ts': 'issueGrant',
  'auth/principal-grant-issue.helper.ts': 'issueGrantIn',
  'auth/principal-grant-transition.helper.ts': 'reinstate, narrow',
  'auth/principal-grant-transitions.service.ts': 'reinstate, narrow',
  'auth/principal-grant.store.ts': 'the store the writers above call',
  'auth/role-grants/role-grant-issue.helper.ts':
    'writeRoleGrant, issueRoleGrant',
  'auth/role-grants/role-grant-invitation.ports.ts':
    'writeRoleGrant: passes ids read from the invitation row',
  'auth/principal-exit-fence.helper.ts':
    'ends or narrows the grants of one who leaves; gives no duty',
  'gdpr/gdpr-canonical-membership.helper.ts':
    'ends the grants of one erased; gives no duty',
  'auth/role-grants/platform-grant-issue.helper.ts':
    'platform scope: no tenant or school id; open follow-up',
  'auth/role-grants/platform-operator-bootstrap.helper.ts':
    'platform scope, local command line only',
  'auth/role-grants/release-owner-grant.helper.ts':
    'platform scope: no tenant or school id',
  'university/university-research-grants.controller.ts':
    'research funding, not access_grants',
};

/** The input type of each entry, and where it is declared. */
const INPUTS: [string, string, string][] = [
  [
    'writeRoleGrant',
    'auth/role-grants/role-grant-issue.helper.ts',
    'RoleGrantWrite',
  ],
  [
    'issueRoleGrant',
    'auth/role-grants/dto/role-grants.dto.ts',
    'RoleGrantIssueDto',
  ],
  [
    'issueRoleGrant actor.',
    'auth/role-grants/role-grant-rules.helper.ts',
    'RoleGrantActor',
  ],
  [
    'naming',
    'approver-grants/approver-grants-lifecycle.helper.ts',
    'NominationInput',
  ],
  ['naming actor.', 'auth/principal-capabilities.guard.ts', 'PrincipalActor'],
  [
    'issueGrant',
    'auth/dto/principal-capabilities.dto.ts',
    'PrincipalCapabilitiesIssueGrantDto',
  ],
  [
    'issueGrantIn',
    'auth/dto/principal-capabilities.dto.ts',
    'PrincipalCapabilitiesIssueGrantDto',
  ],
];
/** Id-shaped fields that name no tenant, school or person. */
const OTHER_IDS = ['intentId', 'intent_id', 'supersedesGrantId'];

function declaredIds(file: string, type: string): string[] {
  const text = source(file);
  const found = new RegExp(`(?:interface|class) ${type}\\b[^{]*\\{`).exec(text);
  if (!found) throw new Error(`${type} is not declared in ${file}`);
  const from = found.index + found[0].length;
  const inside = text.slice(from, text.indexOf('\n}', from));
  return [...inside.matchAll(/^ {2}(?:readonly )?(\w+)[?!]?:/gm)]
    .map((match) => match[1])
    .filter((field) => /(Id|_id|By)$/.test(field))
    .filter((field) => !OTHER_IDS.includes(field));
}

describe('the table is complete (FR-034)', () => {
  it('lists every file that writes a grant', () => {
    const found = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
      .map((file) => relative(SRC, join(SRC, file)))
      .filter((file) => file.endsWith('.ts'))
      .filter((file) => !/spec|\.test\.|fixture|testing\//.test(file))
      .filter((file) => WRITES.test(source(file)));
    expect(found.sort()).toEqual(Object.keys(FILES).sort());
  });

  it.each(INPUTS)(
    '%s walks every id that %s declares on %s',
    (entry, file, type) => {
      const [name, prefix = ''] = entry.split(' ');
      const walked = Object.keys(WRITERS[name].ids);
      const declared = declaredIds(file, type);
      expect(declared.length).toBeGreaterThan(0);
      for (const field of declared)
        expect(walked).toContain(`${prefix}${field}`);
    },
  );
});
