/**
 * INV-TENANCY-099: the audience and quiet-hours lifecycles (feature 09). The
 * guard is SupabaseGuard alone; the service decides. Drafting needs the stored
 * communication.dispatch school grant with a second factor, publishing and
 * signing need the school-named approver who did not draft, and the lists admit
 * either. The compiled module runs, so both sources are the shipped ones.
 */
import {
  ADMIN,
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../../approver-grants/approver-families';
import { requestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { requestSnapshotReads } from '../../auth/request-snapshot-prisma.spec-helper';
import { table as grantTable } from '../../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  IDS,
  table,
  type Row,
} from '../../communication/audiences/comm-lifecycle-fake.spec-helper';
import { CommAudienceController } from '../../communication/audiences/comm-audience.controller';
import { CommAudienceModule } from '../../communication/audiences/comm-audience.module';
import { CommQuietHoursPolicyController } from '../../communication/quiet-hours-policy/comm-quiet-hours-policy.controller';
import { CommQuietHoursPolicyModule } from '../../communication/quiet-hours-policy/comm-quiet-hours-policy.module';
import {
  answer,
  inModule,
  personRequest,
} from './G3.3.approver-kit.spec-helper';
import {
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

type Sql = { text: string; values: unknown[] };

const START = new Date('2026-01-01T00:00:00Z');
const DRAFT = '99999999-0000-4000-8000-000000000001';

interface Attempt {
  tenant?: string;
  school?: string;
  impersonated?: boolean;
  revoked?: boolean;
  noSecondFactor?: boolean;
  /** The caller wrote the draft being approved. */
  own?: boolean;
}

/**
 * The grant table with the one filter the fake does not model: a nomination is
 * read by `operations: { equals }`, which must not match an ordinary grant.
 */
function exactOperations(rows: Row[]) {
  interface Query {
    where?: { operations?: { equals?: string[] } };
  }
  const narrowed = (query: Query) => {
    const wanted = query.where?.operations?.equals;
    return grantTable(
      wanted
        ? rows.filter(
            (r) => JSON.stringify(r.operations) === JSON.stringify(wanted),
          )
        : rows,
      [],
    );
  };
  // One forwarder for both reads: each caller's own `take` reaches the table.
  const read = (method: 'findMany' | 'findFirst') => (query: Query) =>
    narrowed(query)[method](query);
  return { rows, findMany: read('findMany'), findFirst: read('findFirst') };
}

/** One school's grants, nominations and records; PERSON is the caller. */
function store(family: string, approver: boolean, attempt: Attempt) {
  const w = world();
  const grants = grantTable([], []);
  const base = {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    scope_kind: 'SCHOOL',
    principal_id: PERSON,
    status: 'ACTIVE',
    purposes: [],
    delegable: false,
    mfa_condition: 'NONE',
    effective_from: START,
    effective_to: null,
  };
  // Staff membership, then the authority under proof.
  grants.rows.push({ ...base, id: 'staff', role: 'teacher', operations: [] });
  const held = {
    ...base,
    id: 'authority',
    role: null,
    operations: [
      approver ? approverOperation(family) : 'communication.dispatch',
    ],
  };
  if (approver) w.nominated({ operations: held.operations });
  else grants.rows.push(held);
  const revoke = () => {
    const rows = approver ? w.db.access_grants.rows : grants.rows;
    w.db.access_grant_revocations.rows.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      grant_id: rows[rows.length - 1].id,
    });
  };
  if (attempt.revoked) revoke();
  // The approver reads its own grant table; the author read needs `has`.
  if (!approver)
    Object.assign(w.db, {
      access_grants: exactOperations(grants.rows),
      access_grant_revocations: grantTable(
        w.db.access_grant_revocations.rows,
        [],
      ),
    });
  return w;
}

/** Every record carries a school, so a dropped predicate shows in the answer. */
function records(attempt: Attempt) {
  const drafter = attempt.own ? PERSON : ADMIN;
  const draft = {
    id: DRAFT,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    drafted_by: drafter,
    conversation_id: IDS.conversation,
    purpose: 'guardian_messaging',
    locale: 'en',
    channel: 'SMS',
    version: 1,
    series_id: 'series-1',
    supersedes_audience_id: null,
    window_kind: 'daily',
    start_minute: 0,
    end_minute: 60,
    timezone: 'Africa/Nairobi',
    effective_from: START,
    effective_to: null,
    created_at: START,
  };
  const rows: Record<string, Row[]> = {
    conversation_participants: [
      {
        tenant_id: TENANT,
        conversation_id: IDS.conversation,
        user_id: PERSON,
        left_at: null,
      },
    ],
    communication_language_activations: [
      { tenant_id: TENANT, language_code: 'en' },
    ],
    comm_recipient_relationships: [
      {
        id: IDS.link,
        tenant_id: TENANT,
        purpose: 'guardian_messaging',
        state: 'established',
        effective_from: START,
        effective_to: null,
        learner_ref: IDS.learner,
        person_ref: IDS.guardian,
      },
    ],
    students: [
      {
        id: IDS.learner,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
      },
    ],
    guardians: [{ id: IDS.guardian, tenant_id: TENANT }],
    comm_audience_drafts: [draft],
    comm_audience_draft_members: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        draft_id: DRAFT,
        recipient_relationship_id: IDS.link,
      },
    ],
    comm_dispatch_audiences: [],
    comm_dispatch_audience_members: [],
    comm_quiet_hours_policy_drafts: [{ ...draft }],
    comm_quiet_hours_policies: [],
  };
  return rows;
}

const WRITES: Record<string, string> = {
  'audience:draft': 'comm_audience_drafts',
  'audience:publish': 'comm_dispatch_audiences',
  'quiet:draft': 'comm_quiet_hours_policy_drafts',
  'quiet:sign': 'comm_quiet_hours_policies',
};

export const proveCommLifecycle: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const audience = route.controller === CommAudienceController;
  if (audience)
    requireHandler(
      route,
      CommAudienceController,
      'listCandidates',
      'draft',
      'publish',
      'listDrafts',
      'listDraftMembers',
      'listPublished',
    );
  else
    requireHandler(
      route,
      CommQuietHoursPolicyController,
      'draft',
      'sign',
      'listDrafts',
      'listSigned',
    );
  const method = route.handler.name;
  const family = audience
    ? 'communication.audience'
    : 'communication.quiet_hours';
  const approves = method === 'publish' || method === 'sign';
  const written = WRITES[`${audience ? 'audience' : 'quiet'}:${method}`];

  const decide = async (attempt: Attempt = {}): Promise<string> => {
    const school = attempt.school ?? SCHOOL;
    const tenant = attempt.tenant ?? TENANT;
    const w = store(family, approves, attempt);
    const rows = records(attempt);
    const scoped: unknown[] = [];
    for (const [name, held] of Object.entries(rows))
      Object.assign(w.db, { [name]: table(held, name.slice(0, 8)) });
    // The candidate read is SQL: its bound values are what scopes it. Every
    // other raw read (the database clock) stays the world's.
    const clock = w.db.$queryRaw.getMockImplementation();
    w.db.$queryRaw.mockImplementation((query?: Sql) => {
      if (query?.text?.includes('comm_recipient_relationships')) {
        scoped.push(...query.values);
        return Promise.resolve([]);
      }
      return clock?.(query) as ReturnType<NonNullable<typeof clock>>;
    });
    const req = personRequest(route, PERSON, attempt.impersonated);
    req.user.tenant_id = tenant;
    const snapshot = requestSnapshotReads({
      tenantId: tenant,
      elevations: attempt.noSecondFactor
        ? []
        : [{ factor_id: 'f', elevated_at: new Date(), principal_epoch: 1 }],
    });
    await requestAuthorizationSnapshot(snapshot as never, req);
    const module = await inModule(
      audience ? CommAudienceModule : CommQuietHoursPolicyModule,
      /./,
      w.prisma,
      req,
    );
    const controller = await module.resolve(
      (audience
        ? CommAudienceController
        : CommQuietHoursPolicyController) as typeof CommAudienceController,
    );
    const write = {
      intent_id: IDS.link,
      organization_id: school,
      reason: 'Term notices',
    };
    const list = { organization_id: school };
    const args: Record<string, unknown[]> = {
      listCandidates: [{ ...list, purpose: 'guardian_messaging' }, req],
      draft: [
        audience
          ? {
              ...write,
              conversation_id: IDS.conversation,
              purpose: 'guardian_messaging',
              locale: 'en',
              member_relationship_ids: [IDS.link],
            }
          : {
              ...write,
              channel: 'SMS',
              window_kind: 'daily',
              start_minute: 0,
              end_minute: 60,
              timezone: 'Africa/Nairobi',
              effective_from: START.toISOString(),
            },
        req,
      ],
      publish: [DRAFT, write, req],
      sign: [DRAFT, write, req],
      listDrafts: [list, req],
      listDraftMembers: [DRAFT, list, req],
      listPublished: [list, req],
      listSigned: [list, req],
    };
    const before = written ? rows[written].length : 0;
    const result = await answer(async () => {
      await Reflect.apply(route.handler, controller, args[method]);
      return 'ADMIT';
    });
    await module.close();
    if (written) {
      const made = rows[written]
        .slice(before)
        .map((r) => String(r.organization_id));
      return `${result} written=${made.join(',') || 'none'}`;
    }
    if (method === 'listCandidates' && result === 'ADMIT')
      return `ADMIT scoped=${scoped.includes(tenant) && scoped.includes(school)}`;
    return result;
  };

  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: FOREIGN },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
    ...(approves ? { ownDraft: { own: true } } : {}),
    ...(approves ? {} : { noSecondFactor: { noSecondFactor: true } }),
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);

  const none = written ? ' written=none' : '';
  // The capability refusal carries no code of its own.
  const denied = approves ? '403 COMM.APPROVAL.APPROVER_REQUIRED' : '403';
  return {
    actual,
    expected: {
      positive:
        method === 'listCandidates'
          ? 'ADMIT scoped=true'
          : written
            ? `ADMIT written=${SCHOOL}`
            : 'ADMIT',
      siblingSchool: `${denied}${none}`,
      foreignTenant: `404 COMM.LIFECYCLE.SCHOOL_NOT_AVAILABLE${none}`,
      impersonated: `403${none}`,
      afterRevocation: `${denied}${none}`,
      ...(approves
        ? { ownDraft: `403 COMM.APPROVAL.SELF_REFUSED${none}` }
        : { noSecondFactor: `403${none}` }),
    },
  };
};
