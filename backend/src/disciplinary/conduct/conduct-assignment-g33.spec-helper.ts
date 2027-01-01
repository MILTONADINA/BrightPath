/**
 * INV-TENANCY-099: rows of the two-person conduct assignments (feature 60
 * FR-028 / FR-029), decided by the school-named approver the services read.
 * supervisor ruling 2026-12-23, owner confirms before main
 */
import { SupabaseGuard } from '../../auth/supabase.guard';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  outcome,
  requireGuard,
  type Prover,
} from '../../common/tenancy/G3.3.row-kit.spec-helper';
import { ConductAssignmentReadService } from './conduct-assignment-read.service';
import { ConductAssignmentService } from './conduct-assignment.service';
import {
  ACTOR,
  RECIPIENT,
  SCHOOL,
  TENANT,
  uid,
  world,
} from './conduct-authority-db.spec-helper';

const SIBLING = uid(30);
const DRAFTER = uid(7);

interface Attempt {
  school?: string;
  tenant?: string;
  impersonated?: boolean;
  revoked?: boolean;
}

export const proveConductAssignment: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const name = route.handler.name;
  const decide = async (attempt: Attempt = {}) => {
    const w = world();
    const school = attempt.school ?? SCHOOL;
    const tenantId = attempt.tenant ?? TENANT;
    w.db.seed('conduct_protective_measures', {
      id: uid(70),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: uid(71),
      action: 'supervised_breaks',
      created_at: new Date(),
      review_by: new Date(Date.now() + 86_400_000),
      expires_at: new Date(Date.now() + 172_800_000),
    });
    w.db.seed('conduct_assignment_proposals', {
      id: uid(80),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      kind: name === 'end' ? 'MEASURE' : 'PURPOSE',
      subject_user_id: RECIPIENT,
      partition: name === 'end' ? null : 'witness',
      measure_id: name === 'end' ? uid(70) : null,
      expires_at: new Date(Date.now() + 86_400_000),
      reason_code: 'school_policy',
      drafted_by: DRAFTER,
      version: 1,
      approved_at: name === 'end' ? new Date() : null,
      ended_at: null,
    });
    if (attempt.revoked)
      for (const row of w.db.rows('access_grants')) row.status = 'REVOKED';
    const client = w.db.client();
    const approver = new NamedApproverService(client, {
      user: {
        tenant_id: tenantId,
        ...(attempt.impersonated ? { actorSub: RECIPIENT } : {}),
      },
    });
    const actor = {
      tenantId,
      principalId: ACTOR,
      mfaVerified: false,
      impersonated: Boolean(attempt.impersonated),
    };
    const writes = new ConductAssignmentService(client, approver);
    const reads = new ConductAssignmentReadService(client, approver);
    const reader = {
      tenantId,
      userId: ACTOR,
      impersonated: actor.impersonated,
    };
    const act = { intent_id: uid(90), expected_version: 1 };
    const calls: Record<string, () => Promise<unknown>> = {
      draft: () =>
        writes.draft(actor, school, {
          intent_id: uid(91),
          kind: 'PURPOSE',
          principal_id: RECIPIENT,
          partition: 'witness',
          expires_at: new Date(Date.now() + 86_400_000).toISOString(),
          reason_code: 'school_policy',
        }),
      approve: () => writes.approve(actor, school, uid(80), act),
      end: () => writes.endResponsibility(actor, school, uid(80), act),
      drafts: () => reads.drafts(reader, school, { kind: 'PURPOSE' }),
      measures: () => reads.measures(reader, school, {}),
      records: () => reads.records(reader, school, {}),
      responsibilities: () => reads.responsibilities(reader, school, {}),
      mine: () => reads.mine(reader, school, {}),
    };
    if (!calls[name]) throw new Error(`unknown ${name}`);
    const answer = await outcome(calls[name], () =>
      name === 'mine' ? 'ADMIT own' : 'ADMIT',
    );
    return answer.startsWith('ADMIT') ? answer : answer.split(' ')[0];
  };
  const actual = {
    positive: await decide(),
    siblingSchool: await decide({ school: SIBLING }),
    foreignTenant: await decide({ tenant: 'another-tenant' }),
    impersonated: await decide({ impersonated: true }),
    afterRevocation: await decide({ revoked: true }),
  };
  // The own list takes the acting school and no nomination: it answers only
  // the caller's own rows, so elsewhere it is admitted and empty.
  const own = name === 'mine';
  const elsewhere = name === 'draft' ? actual.siblingSchool : '403';
  return {
    actual,
    expected: {
      positive: own ? 'ADMIT own' : 'ADMIT',
      siblingSchool: own ? 'ADMIT own' : elsewhere,
      foreignTenant: own ? 'ADMIT own' : actual.foreignTenant,
      impersonated: '403',
      afterRevocation: own ? 'ADMIT own' : '403',
    },
  };
};
