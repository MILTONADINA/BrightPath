import type { Server } from 'node:http';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { UniversityQualificationFactsController } from '../../university/university-qualification-facts.controller';
import { UniversityQualificationPoliciesController } from '../../university/university-qualification-policies.controller';
import {
  nomination,
  qualificationApp,
  world,
  ROOT,
  PERSON,
  PROGRAMME,
  SCHOOL,
  SIBLING,
  STUDENT,
  TENANT,
} from '../../university/university-qualification-http.spec-helper';
import { requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

/** Exercise the mapped handler through Nest, including service-level nomination reads. */
export const proveQualification: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const name = route.handler.name;
  const facts = ['programmes', 'subjects', 'record', 'list'];
  if (
    route.controller !==
    (facts.includes(name)
      ? UniversityQualificationFactsController
      : UniversityQualificationPoliciesController)
  )
    throw new Error(`Unexpected qualification controller: ${route.binding}`);
  const w = world();
  const app = await qualificationApp(w);
  const family = 'lecturer_qualification';
  const path = `${ROOT}/${family}`;
  const api = request(app.getHttpServer() as Server);
  const school = { tenant_id: TENANT, organization_id: SCHOOL };
  const programme = { programme_id: PROGRAMME };
  const base = { reason: 'review', evidence: ['ref'], intent_id: 'intent-1' };
  const dates = {
    effective_from: new Date(0),
    effective_to: new Date('2099-01-01'),
  };
  const policy = {
    ...school,
    ...programme,
    ...dates,
    codes: ['A'],
    family,
    version: 1,
    supersedes_id: null,
  };
  const draft = { ...policy, id: STUDENT, actor_id: PERSON };
  w.prisma.university_qualification_policy_drafts.rows.push(draft);
  if (name === 'record' || name === 'current')
    w.prisma.university_qualification_policies.rows.push({
      ...policy,
      id: STUDENT,
    });
  const staff = {
    ...school,
    id: STUDENT,
    user_id: PERSON,
    employment_status: 'active',
  };
  w.prisma.staff.rows.push(staff);
  const ask = () => {
    switch (name) {
      case 'programmes':
        return api.get(`${ROOT}/programmes`);
      case 'subjects':
        return api.get(`${path}/subjects`);
      case 'list':
        return api.get(`${path}/facts`).query(programme);
      case 'current':
        return api.get(`${path}/current`).query(programme);
      case 'drafts':
        return api.get(`${path}/drafts`).query(programme);
      case 'draft':
        return api
          .post(`${path}/drafts`)
          .send({ ...base, ...programme, ...dates, codes: ['A'] });
      case 'publish':
        return api
          .post(`${path}/publications`)
          .send({ ...base, draft_id: STUDENT });
      case 'record':
        return api.post(`${path}/facts`).send({
          ...base,
          ...programme,
          subject_id: STUDENT,
          criterion: 'A',
          state: 'accepted',
          effective_to: dates.effective_to,
        });
      default:
        throw new Error(`No qualification row for ${name}`);
    }
  };
  const status = async () => String((await ask()).status);
  const runtime = process.env.NODE_ENV;
  try {
    // The family middleware must refuse even a nominee in production.
    // Then exercise the same HTTP stack in its non-release authoring mode.
    w.accessGrants.rows.push(nomination(family));
    const restricted = await status();
    w.accessGrants.rows.pop();
    process.env.NODE_ENV = 'test';
    const actual: Record<string, string> = {
      restricted,
      missing: await status(),
    };
    const grant = nomination(family, { organization_id: SIBLING });
    w.accessGrants.rows.push(grant);
    actual.sibling = await status();
    grant.organization_id = SCHOOL;
    grant.tenant_id = SIBLING;
    actual.foreign = await status();
    grant.tenant_id = TENANT;
    w.actingFor = { actorSub: SIBLING };
    actual.support = await status();
    w.actingFor = {};
    const expected: Record<string, string> = {
      restricted: '404',
      missing: '403',
      sibling: '403',
      foreign: '403',
      support: '403',
      admitted: '200',
      revoked: '403',
    };
    if (name === 'publish' || name === 'record') {
      actual.self = await status();
      expected.self = '422';
      draft.actor_id = STUDENT;
      staff.user_id = STUDENT;
    }
    actual.admitted = await status();
    w.revocations.rows.push({ ...school, grant_id: grant.id });
    actual.revoked = await status();
    return { actual, expected };
  } finally {
    if (runtime === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = runtime;
    await app.close();
  }
};
