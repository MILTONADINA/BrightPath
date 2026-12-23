/**
 * INV-TENANCY-099: the governed finance routes (feature 19 FR-031, FR-032,
 * FR-035). Their authority is decided inside the handler: the real RolesGuard
 * takes the school scope from live user_roles rows, the real controller and
 * service refuse outside it, the fund and provider routes also need a current
 * school grant, and a procurement publication needs a school-named approver.
 *
 * The services send raw SQL, so the double below applies each predicate only
 * when the statement carries it, with the value bound to it: a statement that
 * drops the tenant or school predicate answers with the other school's rows and
 * the row fails. The SQL itself is run on a real database by
 * finance/finance-governance.pglite-runner.mjs and
 * finance/procurement-governance.pglite-runner.mjs.
 */
import { Prisma } from '@prisma/client';
import { RolesGuard } from '../../auth/roles.guard';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { FinanceGovernanceController } from '../../finance/finance-governance.controller';
import { FinanceGovernanceService } from '../../finance/finance-governance.service';
import { ProcurementGovernanceController } from '../../finance/procurement-governance.controller';
import { PROCUREMENT_APPROVER_PORT } from '../../finance/procurement-governance-contract.helper';
import { ProcurementGovernanceService } from '../../finance/procurement-governance.service';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  routeContext,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  grantWorld,
  IMPERSONATED,
  liveSnapshotPrisma,
  NAMES_SIBLING,
  outcome,
  requireGuard,
  requireHandler,
  same,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const DRAFTER = '00000000-0000-4000-8000-0000000000d1';
const DRAFT_ID = '00000000-0000-4000-8000-0000000000d2';
const INTENT = '00000000-0000-4000-8000-0000000000d3';

type Rec = Record<string, unknown>;
interface School {
  tenant: string;
  school: string;
}

/** The value bound to `column = $n`, or undefined when the SQL omits it. */
function bound(sql: Prisma.Sql, column: string): unknown {
  const hit = new RegExp(`(?<![\\w.])${column} = \\$(\\d+)`).exec(sql.text);
  return hit ? sql.values[Number(hit[1]) - 1] : undefined;
}

/** The values of `column IN (...)`, or undefined when the SQL omits it. */
function boundList(sql: Prisma.Sql, column: string): unknown[] | undefined {
  const hit = new RegExp(`(?<![\\w.])${column} IN \\(([^)]*)\\)`).exec(sql.text);
  return hit
    ? [...hit[1].matchAll(/\$(\d+)/g)].map((m) => sql.values[Number(m[1]) - 1])
    : undefined;
}

const keeps = (want: unknown, actual: unknown) =>
  want === undefined || want === actual;

/** Schools, roles, grants and drafts of two tenants behind the real SQL. */
function world(roleRows: readonly School[], grants: readonly School[]) {
  const roles: Rec[] = [];
  const held = grants.map((g, i) => ({ ...g, id: `grant-${i}` }));
  const revoked: string[] = [];
  const drafts: Rec[] = [];
  const written: Rec[] = [];
  const setRoles = (role: string, rows: readonly School[]) =>
    roles.splice(
      0,
      roles.length,
      ...rows.map((r) => ({
        user_id: PRINCIPAL_A1,
        tenant_id: r.tenant,
        role,
        organization_id: r.school,
      })),
    );
  setRoles('finance', roleRows);
  const liveGrant = (sql: Prisma.Sql, school: unknown) =>
    held.some(
      (g) =>
        keeps(bound(sql, 'g\\.tenant_id'), g.tenant) &&
        g.school === school &&
        keeps(bound(sql, 'g\\.principal_id'), PRINCIPAL_A1) &&
        !(
          sql.text.includes('access_grant_revocations') &&
          revoked.includes(g.id)
        ),
    );
  const insert = (sql: Prisma.Sql): Rec[] => {
    const columns = /\(([^)]+)\)\s*VALUES/
      .exec(sql.text)?.[1]
      .replace(/\s/g, '')
      .split(',');
    if (!columns) throw new Error('unmodelled insert');
    const row: Rec = Object.fromEntries(
      columns.map((name, i) => [name, sql.values[i]]),
    );
    if (typeof row.content === 'string') row.content = JSON.parse(row.content);
    written.push(row);
    return [row];
  };
  const visibleDrafts = (sql: Prisma.Sql): Rec[] => {
    const schools = boundList(sql, 'd\\.organization_id');
    return drafts.filter(
      (d) =>
        keeps(bound(sql, 'd\\.tenant_id'), d.tenant_id) &&
        (!schools || schools.includes(d.organization_id)) &&
        (!sql.text.includes('public.access_grants g') ||
          liveGrant(sql, d.organization_id)),
    );
  };
  const oneDraft = (sql: Prisma.Sql): Rec[] => {
    const schools = boundList(sql, 'organization_id');
    return drafts.filter(
      (d) =>
        keeps(bound(sql, 'id'), d.id) &&
        keeps(bound(sql, 'tenant_id'), d.tenant_id) &&
        keeps(bound(sql, 'organization_id'), d.organization_id) &&
        (!schools || schools.includes(d.organization_id)),
    );
  };
  const answer = (sql: Prisma.Sql): unknown[] => {
    const text = sql.text;
    if (text.includes('SELECT g.id'))
      return liveGrant(
        sql,
        sql.values[
          Number(/g\.organization_id = \$(\d+)/.exec(text)?.[1] ?? 0) - 1
        ],
      )
        ? [{ id: 'grant' }]
        : [];
    if (text.includes('FROM public.organizations'))
      return [{ id: bound(sql, 'id') }];
    if (text.includes('INSERT INTO')) return insert(sql);
    if (text.includes('COUNT(*)'))
      return [{ total: visibleDrafts(sql).length }];
    if (text.includes('_drafts d')) return visibleDrafts(sql);
    if (/FROM public\.finance_\w+_drafts/.test(text) && !/intent_id/.test(text))
      return oneDraft(sql);
    return []; // no replay, no published version
  };
  const snapshot = liveSnapshotPrisma(TENANT_A, {
    user_roles: table(roles, []),
    organizations: grantWorld().prisma.organizations,
    schools: table([], []),
  });
  const authSession = snapshot.$queryRaw as () => Promise<unknown>;
  const prisma: Rec = {
    ...snapshot,
    $queryRaw: (...args: unknown[]) => {
      const sql = Array.isArray(args[0])
        ? Prisma.sql(args[0] as never, ...args.slice(1))
        : (args[0] as Prisma.Sql);
      return sql.text.includes('auth.sessions')
        ? authSession()
        : Promise.resolve(answer(sql));
    },
    $executeRaw: () => Promise.resolve(1),
    $transaction: (run: (tx: Rec) => unknown) => Promise.resolve(run(prisma)),
    audit_logs: { create: ({ data }: { data: Rec }) => Promise.resolve(data) },
    audit_facts: {
      findFirst: () => Promise.resolve(null),
      create: ({ data }: { data: Rec }) => Promise.resolve(data),
    },
  };
  const addDraft = (tag: string, tenant: string, school: string, over: Rec) =>
    drafts.push({
      id: tag,
      tenant_id: tenant,
      organization_id: school,
      created_by: DRAFTER,
      created_at: new Date('2026-12-01T00:00:00Z'),
      ...over,
    });
  return {
    prisma,
    written,
    addDraft,
    setRoles,
    revokeGrants: () => revoked.push(...held.map((g) => g.id)),
  };
}

type World = ReturnType<typeof world>;
const A1: School = { tenant: TENANT_A, school: LEAF_A1 };
const A2: School = { tenant: TENANT_A, school: LEAF_A2 };
const B1: School = { tenant: TENANT_B, school: LEAF_A1 };

/** Run the real RolesGuard, then the handler, over one request. */
async function through(
  w: World,
  route: CompiledRoute,
  handler: (req: never) => Promise<unknown>,
  admitted: (result: unknown) => string,
  extra: Extra,
): Promise<string> {
  const guard = await fromModule(RolesGuard, w.prisma);
  const req = sessionRequest(route, extra);
  let result: unknown;
  return outcome(
    async () => {
      if (!(await guard.canActivate(routeContext(route, req)))) return false;
      result = await handler(req as never);
      return true;
    },
    () => admitted(result),
  );
}

const wrote = (w: World) => () => {
  const row = w.written[0] ?? {};
  return `ADMIT:${String(row.tenant_id)}:${String(row.organization_id)}`;
};
const listed = (result: unknown) =>
  `ADMIT:${(result as { data: { id: string }[] }).data.map((d) => d.id).join()}`;
const ADMIT_A1 = `ADMIT:${TENANT_A}:${LEAF_A1}`;

const fundPolicy = {
  rules: [
    {
      purpose_ref: 'school-purpose-1',
      currency: 'KES',
      custody_ref: 'school-custody-1',
      retirement_rule_ref: 'school-retirement-1',
    },
  ],
};

/** FR-035: draft, publish and list of fund and provider records. */
export const proveFinanceGovernance: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireHandler(
    route,
    FinanceGovernanceController,
    'draft',
    'publish',
    'listDrafts',
  );
  const action = route.handler.name;
  const run = async (
    w: World,
    school = LEAF_A1,
    extra: Extra = {},
    draftId = school === LEAF_A1 ? DRAFT_ID : 'd-sibling',
  ): Promise<string> => {
    const controller = await fromModule(FinanceGovernanceController, w.prisma, [
      FinanceGovernanceService,
    ]);
    const draftDto = {
      organization_id: school,
      family: 'FUND_POLICY',
      subject_ref: 'policy',
      content: fundPolicy,
      intent_id: INTENT,
    };
    const publicationDto = {
      organization_id: school,
      draft_id: draftId,
      intent_id: INTENT,
      expected_previous_id: null,
      event_kind: 'PUBLISH',
      effective_from: '2099-01-01T00:00:00.000Z',
      effective_to: '2099-02-01T00:00:00.000Z',
      reason: 'school-reason-1',
      evidence_ref: 'school-evidence-1',
      provenance_ref: 'school-provenance-1',
    };
    const body =
      action === 'draft'
        ? draftDto
        : action === 'publish'
          ? publicationDto
          : {};
    w.written.length = 0;
    return through(
      w,
      route,
      async (req) =>
        action === 'draft'
          ? controller.draft(req, draftDto as never)
          : action === 'publish'
            ? controller.publish(req, publicationDto as never)
            : controller.listDrafts(req, {}),
      action === 'listDrafts' ? listed : wrote(w),
      { body, ...extra },
    );
  };
  const make = (roleRows: School[], grants: School[], drafter = DRAFTER) => {
    const w = world(roleRows, grants);
    const stored = {
      family: 'FUND_POLICY',
      subject_ref: 'policy',
      content: fundPolicy,
      created_by: drafter,
    };
    w.addDraft(DRAFT_ID, TENANT_A, LEAF_A1, stored);
    w.addDraft('d-sibling', TENANT_A, LEAF_A2, stored);
    w.addDraft('d-foreign', TENANT_B, LEAF_A1, stored);
    return w;
  };
  const list = action === 'listDrafts';
  const admit = list ? `ADMIT:${DRAFT_ID}` : ADMIT_A1;
  // A list with no live grant is admitted and holds nothing.
  const noGrant = list ? 'ADMIT:' : '403';
  const live = make([A1], [A1]);
  const actual: Record<string, string> = {
    positive: await run(live),
    grantlessSchool: await run(
      make([A1, A2], [A1]),
      list ? LEAF_A1 : LEAF_A2,
    ),
    foreignRole: await run(make([B1], [B1])),
    foreignGrant: await run(make([A1], [B1])),
    impersonated: await run(live, LEAF_A1, IMPERSONATED),
  };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await run(live, LEAF_A1, {
      ...extra,
      ...(extra.body && { body: { organization_id: LEAF_A2 } }),
    });
  if (action === 'publish') {
    actual.ownWork = await run(make([A1], [A1], PRINCIPAL_A1));
    // A granted approver of one school cannot publish another school's draft.
    actual.otherSchoolDraft = await run(live, LEAF_A1, {}, 'd-sibling');
  }
  actual.beforeRevocation = await run(live);
  live.revokeGrants();
  actual.afterRevocation = await run(live);
  return {
    actual,
    expected: {
      positive: admit,
      grantlessSchool: list ? admit : '403',
      foreignRole: '403',
      foreignGrant: noGrant,
      impersonated: '403',
      ...same(Object.keys(NAMES_SIBLING), '404'),
      ...(action === 'publish'
        ? { ownWork: '403', otherSchoolDraft: '409' }
        : {}),
      beforeRevocation: admit,
      afterRevocation: noGrant,
    },
  };
};

/** FR-031, FR-032: draft, publish and list of procurement records. */
export const proveProcurement: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireHandler(
    route,
    ProcurementGovernanceController,
    'draft',
    'publish',
    'listDrafts',
  );
  const action = route.handler.name;
  const named: Rec[] = [];
  const approvers = {
    isNamedApprover: (school: string, family: string, person: string) =>
      Promise.resolve(
        named.some(
          (n) =>
            n.school === school && n.family === family && n.person === person,
        ),
      ),
  };
  const name = (school: string) =>
    named.splice(0, named.length, {
      school,
      family: 'FINANCE_SUPPLIER',
      person: PRINCIPAL_A1,
    });
  const run = async (
    w: World,
    target = LEAF_A1,
    extra: Extra = {},
    bindSource = true,
  ): Promise<string> => {
    const controller = await fromModule(
      ProcurementGovernanceController,
      w.prisma,
      [
        ProcurementGovernanceService,
        ...(bindSource
          ? [{ provide: PROCUREMENT_APPROVER_PORT, useValue: approvers }]
          : []),
      ],
    );
    const draftDto = {
      organization_id: target,
      kind: 'SUPPLIER',
      event_kind: 'PUBLISH',
      supplier: { name: 'Acme' },
      intent_id: INTENT,
    };
    // A publication names a draft, never a school: the sibling case names the
    // sibling school's draft id.
    const draftId = target === LEAF_A1 ? DRAFT_ID : 'd-sibling';
    const publicationDto = {
      intent_id: INTENT,
      expected_previous_id: null,
      reason: 'school-reason-1',
    };
    const body =
      action === 'draft'
        ? draftDto
        : action === 'publish'
          ? publicationDto
          : {};
    w.written.length = 0;
    return through(
      w,
      route,
      async (req) =>
        action === 'draft'
          ? controller.draft(req, draftDto as never)
          : action === 'publish'
            ? controller.publish(req, draftId, publicationDto as never)
            : controller.listDrafts(req, {}),
      action === 'listDrafts' ? listed : wrote(w),
      { body, ...extra },
    );
  };
  const make = (roleRows: School[], drafter = DRAFTER) => {
    const w = world(roleRows, []);
    const stored = {
      kind: 'SUPPLIER',
      record_id: DRAFT_ID,
      event_kind: 'PUBLISH',
      content: { name: 'Acme' },
      created_by: drafter,
    };
    w.addDraft(DRAFT_ID, TENANT_A, LEAF_A1, stored);
    w.addDraft('d-sibling', TENANT_A, LEAF_A2, stored);
    w.addDraft('d-foreign', TENANT_B, LEAF_A1, stored);
    return w;
  };
  const publish = action === 'publish';
  const admit = action === 'listDrafts' ? `ADMIT:${DRAFT_ID}` : ADMIT_A1;
  name(LEAF_A1);
  const live = make([A1]);
  const actual: Record<string, string> = {
    positive: await run(live),
    foreignRole: await run(make([B1])),
    impersonated: await run(live, LEAF_A1, IMPERSONATED),
  };
  if (action !== 'listDrafts')
    actual.siblingSchool = await run(live, LEAF_A2);
  for (const [naming, extra] of Object.entries(NAMES_SIBLING))
    actual[naming] = await run(live, LEAF_A1, {
      ...extra,
      ...(extra.body && { body: { organization_id: LEAF_A2 } }),
    });
  if (publish) {
    actual.productionSource = await run(live, LEAF_A1, {}, false);
    actual.ownWork = await run(make([A1], PRINCIPAL_A1));
    name(LEAF_A2);
    actual.namedInSiblingOnly = await run(live);
    name(LEAF_A1);
  }
  actual.beforeRevocation = await run(live);
  // A publication ends with the naming; the others end with the role row.
  if (publish) named.splice(0, named.length);
  else live.setRoles('finance', []);
  actual.afterRevocation = await run(live);
  const unnamed = publish ? '409' : '403';
  return {
    actual,
    expected: {
      positive: admit,
      foreignRole: '403',
      impersonated: '403',
      // A draft of the sibling school is not found; naming it is refused.
      ...(action === 'listDrafts' ? {} : { siblingSchool: '404' }),
      ...same(Object.keys(NAMES_SIBLING), '404'),
      ...(publish
        ? { productionSource: '409', ownWork: '409', namedInSiblingOnly: '409' }
        : {}),
      beforeRevocation: admit,
      afterRevocation: unnamed,
    },
  };
};
