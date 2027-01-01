/**
 * INV-TENANCY-099: the ethics approval and data grant rows (feature 30 FR-102,
 * feature 77 FR-035 to FR-037), each over HTTP through the university module's
 * own guards and services.
 */
import request from 'supertest';
import {
  ETHICS,
  PROJECT,
  alsoInSibling,
  campus,
  name,
  universityOver,
  type Campus,
} from '../../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ApproverGrantsService } from '../../approver-grants/approver-grants.service';
import {
  ADMIN,
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  actor,
} from '../../approver-grants/approver-grants.spec-helper';
import {
  ACTS,
  GRANT_FAMILY,
  type Act,
} from '../../university/research-capability-acts.spec-helper';
import { requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

const ROOT = '/university/research';
const read = (operation: string, family: string, path: string): Act => ({
  act: operation,
  operation,
  family,
  path: `${ROOT}/${path}`,
  outcome: {},
  state: 'research_data_grants',
});
const school = `organization_id=${SCHOOL}`;

const READS: Act[] = [
  read(
    'university.research_ethics_request.read',
    ETHICS,
    `ethics/requests?${school}`,
  ),
  read(
    'university.research_ethics_approval_page.read',
    ETHICS,
    `${PROJECT}/ethics-approvals?${school}`,
  ),
  read(
    'university.research_grant_project.read',
    GRANT_FAMILY,
    `grants/projects?${school}`,
  ),
  read(
    'university.research_data_grant_page.read',
    GRANT_FAMILY,
    `${PROJECT}/grants?${school}`,
  ),
  read(
    'university.research_grant_recipient.read',
    GRANT_FAMILY,
    `${PROJECT}/grant-recipients?${school}`,
  ),
  // Feature 77 FR-040 (ledger BM-402): what the three acts pick from.
  read(
    'university.research_act_project.read',
    'university.research_supervisor_assignment',
    `acts/projects?${school}&act=supervisor`,
  ),
  read(
    'university.research_act_person.read',
    'university.research_supervisor_assignment',
    `acts/${PROJECT}/people?${school}&act=supervisor`,
  ),
  read(
    'university.research_act_record.read',
    'university.research_examiner_appointment',
    `acts/${PROJECT}/records?${school}&kind=interval`,
  ),
];

interface Attempt {
  unnamed?: boolean;
  school?: string;
  tenant?: string;
  impersonated?: boolean;
  revoked?: boolean;
  /** The caller is the researcher of the project. */
  own?: boolean;
}

function actOf(binding: string): Act {
  const [method, pattern] = binding.split(' ');
  const shape = new RegExp(`^${pattern.replace(/:[A-Za-z]+/g, '[^/]+')}$`);
  const act = [...ACTS, ...READS].find(
    (row) =>
      (row.body ? 'POST' : 'GET') === method &&
      shape.test(`/api/v1${row.path.split('?')[0]}`),
  );
  if (!act) throw new Error(`${binding}: no research act`);
  return act;
}

/** The caller now belongs to the other tenant, as a real session there would. */
function moveTenant(at: Campus): void {
  const profiles = at.db.profiles.rows;
  profiles.splice(
    profiles.findIndex((row) => row.id === PERSON),
    1,
    { id: PERSON, tenant_id: FOREIGN, status: 'active' },
  );
  at.db.user_roles.rows.push({
    user_id: PERSON,
    tenant_id: FOREIGN,
    organization_id: SCHOOL,
    role: 'registrar',
  });
}

/** The status and whether rows changed; a list also says how much it showed. */
async function decide(act: Act, attempt: Attempt = {}): Promise<string> {
  const at = campus();
  act.arrange?.(at);
  if (attempt.own)
    at.research.students.rows.splice(0, 1, {
      id: 'student-row',
      tenant_id: TENANT,
      profile_id: PERSON,
    });
  const acting = attempt.school ?? SCHOOL;
  if (acting !== SCHOOL) alsoInSibling(at, PERSON);
  if (!attempt.unnamed) {
    const grant = await name(at, PERSON, act.family, acting);
    if (attempt.revoked)
      await new ApproverGrantsService(at.prisma).revoke(actor(ADMIN), {
        organizationId: acting,
        family: act.family,
        grantId: grant.id,
        intentId: grant.id,
        reason: 'Appointment ended',
      });
  }
  if (attempt.tenant) moveTenant(at);
  const rows = () => JSON.stringify(at.research[act.state].rows);
  const before = rows();
  const app = await universityOver(
    at,
    PERSON,
    attempt.tenant ?? TENANT,
    attempt.impersonated ? { actorSub: ADMIN } : {},
  );
  try {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const response = act.body
      ? await request(server).post(act.path).send(act.body())
      : await request(server).get(act.path);
    return `${response.status} changed=${rows() !== before}`;
  } finally {
    await app.close();
  }
}

export const proveResearchHolder: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const act = actOf(route.binding);
  const cases: Record<string, Attempt> = {
    positive: {},
    noGrant: { unnamed: true },
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: FOREIGN },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
  };
  // A write of a decision about a project refuses the project's own researcher.
  const ownRefused = [
    'university.research_ethics_approval.record',
    'university.research_data_grant.issue',
    'university.research_supervisor_assignment.record',
    'university.research_examiner_appointment.record',
    'university.research_result.issue',
  ].includes(act.operation);
  if (ownRefused) cases.ownWork = { own: true };
  // The tertiary family fence (feature 61 FR-003) closes these routes in a
  // release runtime; the authority decision is proven behind it.
  const env = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  const actual: Record<string, string> = {};
  try {
    for (const [label, attempt] of Object.entries(cases))
      actual[label] = await decide(act, attempt);
  } finally {
    process.env.NODE_ENV = env;
  }
  const done = act.body ? '201 changed=true' : '200 changed=false';
  const refused = '403 changed=false';
  return {
    actual,
    expected: {
      positive: done,
      noGrant: refused,
      siblingSchool: refused,
      // A write finds no project of the other tenant before it asks authority.
      foreignTenant: act.body ? '404 changed=false' : refused,
      impersonated: refused,
      afterRevocation: refused,
      // The issuer's own project is refused as a conflict, the approver's as 403.
      ...(ownRefused
        ? {
            // Only the ethics approval answers the researcher as unnamed.
            ownWork: act.operation.includes('ethics')
              ? refused
              : '409 changed=false',
          }
        : {}),
    },
  };
};
