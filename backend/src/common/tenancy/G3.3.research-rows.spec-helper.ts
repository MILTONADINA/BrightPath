/**
 * INV-TENANCY-099: the research capability rows (feature 30 FR-098), each over
 * HTTP through the university module's own guards and services.
 */
import request from 'supertest';
import {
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
  type Act,
} from '../../university/research-capability-acts.spec-helper';
import { requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

interface Attempt {
  unnamed?: boolean;
  school?: string;
  tenant?: string;
  impersonated?: boolean;
  revoked?: boolean;
}

function actOf(binding: string): Act {
  const [method, pattern] = binding.split(' ');
  const shape = new RegExp(`^${pattern.replace(/:[A-Za-z]+/g, '[^/]+')}$`);
  const act = ACTS.find(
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

async function decide(act: Act, attempt: Attempt = {}): Promise<string> {
  const at = campus();
  act.arrange?.(at);
  const school = attempt.school ?? SCHOOL;
  if (school !== SCHOOL) alsoInSibling(at, PERSON);
  if (!attempt.unnamed) {
    const grant = await name(at, PERSON, act.family, school);
    if (attempt.revoked)
      await new ApproverGrantsService(at.prisma).revoke(actor(ADMIN), {
        organizationId: school,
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

export const proveResearchCapability: Prover = async (route) => {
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
  return {
    actual,
    expected: {
      positive: act.body ? '201 changed=true' : '200 changed=false',
      noGrant: '403 changed=false',
      siblingSchool: '403 changed=false',
      foreignTenant: '404 changed=false',
      impersonated: '403 changed=false',
      afterRevocation: '403 changed=false',
    },
  };
};
