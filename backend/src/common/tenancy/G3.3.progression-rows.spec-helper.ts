/** INV-TENANCY-099: the progression policy rows (feature 22 FR-012). The
 * predicate is the school-named approver, with the server-resolved leaf school;
 * every holder here has access_grants rows only.
 */
import { randomUUID } from 'node:crypto';
import { HttpException, type Type } from '@nestjs/common';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { policyActor } from '../../learner-membership/progression-policy-actor.helper';
import { ProgressionPolicyReferencesController } from '../../learner-membership/progression-policy-references.controller';
import { ProgressionPolicyReferencesService } from '../../learner-membership/progression-policy-references.service';
import { ProgressionPolicyVersionsService } from '../../learner-membership/progression-policy-versions.service';
import {
  buildProgressionPolicyWorld,
  policySnapshotFor,
  type PolicyPerson,
} from '../../learner-membership/testing/progression-policy-world';
import { PrismaService } from '../../prisma/prisma.service';
import { requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

interface Caller {
  who: 'approver' | 'drafter' | 'unnamed' | 'sibling' | 'foreign';
  impersonated?: boolean;
  revoked?: boolean;
}

const record = {
  reason_ref: 'school/decision-reason-1',
  evidence_ref: 'school/recorded-evidence-1',
  provenance_ref: 'school/evidence-source-1',
};
const draftInput = (mark = '') => ({
  reason_ref: `${mark}${record.reason_ref}`,
  evidence_ref: `${mark}${record.evidence_ref}`,
  provenance_ref: `${mark}${record.provenance_ref}`,
  intent_id: randomUUID(),
  effective_from: '2027-01-01',
  effective_to: null,
  rule_ref: `${mark}school/progression/rules-v1`,
  required_evidence: [`${mark}final_results`],
  notice_ref: `${mark}school/notice-v1`,
  appeal_ref: `${mark}school/appeal-v1`,
});

/** '<status>[ <code>]' of a refusal; anything else fails the test. */
async function answer(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
    return 'ADMIT';
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    const body = error.getResponse();
    return typeof body === 'object' && 'code' in body
      ? `${error.getStatus()} ${String(body.code)}`
      : `${error.getStatus()}`;
  }
}

/** One call of a route after the school's own draft is stored. */
async function policyCall(method: string, caller: Caller): Promise<string> {
  const policy = buildProgressionPolicyWorld({ grantOnly: true });
  const { ids, prisma, otherSchool } = {
    ids: policy.world.ids,
    prisma: policy.world.prisma,
    otherSchool: policy.otherTenantSchool,
  };
  prisma.tables.progression_policy_versions = [];
  policy.citeIn(ids.tenant, ids.sibling, 'sibling:');
  policy.citeIn(policy.otherTenant, otherSchool, 'foreign:');
  const people: Record<Caller['who'], PolicyPerson> = {
    drafter: policy.person(),
    approver: policy.person(),
    unnamed: policy.person(),
    sibling: policy.person(ids.tenant, ids.sibling),
    foreign: policy.person(policy.otherTenant, otherSchool),
  };
  for (const key of ['drafter', 'approver', 'sibling', 'foreign'] as const)
    policy.name(people[key]);

  const moduleRef = await Test.createTestingModule({
    providers: [
      ProgressionPolicyVersionsService,
      ProgressionPolicyReferencesService,
      NamedApproverService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const within = <T>(tenantId: string, service: Type<T>) => {
    const context = ContextIdFactory.create();
    moduleRef.registerRequestByContextId(
      { user: { tenant_id: tenantId } },
      context,
    );
    return moduleRef.resolve(service, context);
  };
  const resolve = (tenantId: string) =>
    within(tenantId, ProgressionPolicyVersionsService);
  const actorOf = (who: PolicyPerson, impersonated = false) => {
    const request = {
      user: Object.assign(
        { sub: who.id, userId: who.id, tenant_id: who.tenantId },
        impersonated ? { actorSub: randomUUID() } : {},
      ),
    };
    attachSnapshot(request, policySnapshotFor(who));
    return policyActor(request);
  };

  const home = await resolve(ids.tenant);
  const stored = await home.draft(actorOf(people.drafter), draftInput());
  const who = people[caller.who];
  if (caller.revoked)
    prisma.tables.access_grants = prisma
      .rows('access_grants')
      .filter(
        (grant) => !(grant.principal_id === who.id && grant.role === null),
      );
  return answer(async () => {
    const service = await resolve(who.tenantId);
    // policyActor refuses an impersonated session before any read.
    const actor = actorOf(who, caller.impersonated);
    const { id } = stored;
    if (typeof id !== 'string') throw new Error('the stored draft has no id');
    if (method === 'reference.add' || method === 'reference.list') {
      const references = await within(
        who.tenantId,
        ProgressionPolicyReferencesService,
      );
      if (method === 'reference.add') {
        const made = await references.add(actor, {
          intent_id: randomUUID(),
          kind: 'rule',
          title: 'Progression rules',
          body: 'Kept in the school office',
        });
        const row = prisma
          .rows('progression_policy_references')
          .find((reference) => reference.id === made.id);
        if (
          row?.tenant_id !== who.tenantId ||
          row.organization_id !== who.schoolId
        )
          throw new HttpException({ code: 'WRITTEN_OUTSIDE_OWN_SCHOOL' }, 500);
        return made;
      }
      const page = await references.list(actor, { limit: 100 });
      if (!page.data.some((row) => row.code === 'school/notice-v1'))
        throw new HttpException({ code: 'NOT_LISTED' }, 404);
      return page;
    }
    if (method === 'draft') {
      // A draft is written to the caller's own school, never to a named one.
      const mark =
        caller.who === 'sibling' || caller.who === 'foreign'
          ? `${caller.who}:`
          : '';
      const made = await service.draft(actor, draftInput(mark));
      const row = prisma
        .rows('progression_policy_versions')
        .find((version) => version.id === made.id);
      if (
        row?.tenant_id !== who.tenantId ||
        row.organization_id !== who.schoolId
      )
        throw new HttpException({ code: 'WRITTEN_OUTSIDE_OWN_SCHOOL' }, 500);
      return made;
    }
    if (method === 'approve')
      return service.approve(actor, {
        ...record,
        intent_id: randomUUID(),
        draft_id: id,
        base_version_id: null,
      });
    if (method === 'list') {
      const page = await service.list(actor, 100);
      // Another school's caller is answered from their own school only.
      if (!page.data.some((row) => row.id === id))
        throw new HttpException({ code: 'NOT_LISTED' }, 404);
      return page;
    }
    return service.read(actor, id);
  });
}

export const proveProgressionPolicy: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const references = route.controller === ProgressionPolicyReferencesController;
  const method = references
    ? `reference.${route.handler.name}`
    : route.handler.name;
  const allowed: Caller = { who: 'approver' };
  const callers: Record<string, Caller> = {
    positive: allowed,
    unnamed: { who: 'unnamed' },
    siblingSchool: { who: 'sibling' },
    foreignTenant: { who: 'foreign' },
    impersonated: { ...allowed, impersonated: true },
    afterRevocation: { ...allowed, revoked: true },
    ...(method === 'approve' ? { ownDraft: { who: 'drafter' } } : {}),
  };
  const actual: Record<string, string> = {};
  for (const [name, caller] of Object.entries(callers))
    actual[name] = await policyCall(method, caller);
  const notGranted = '403 PROGRESSION.CAPABILITY.NOT_GRANTED';
  const notNamed = method === 'approve' ? '403 APPROVER_NOT_NAMED' : notGranted;
  // Another school's caller acts in their own school: a draft lands there, the
  // list shows none of this school's versions and a version id is not found.
  const outside =
    method === 'draft' || method === 'reference.add'
      ? 'ADMIT'
      : method === 'list' || method === 'reference.list'
        ? '404 NOT_LISTED'
        : '404 PROGRESSION.RESOURCE.NOT_FOUND';
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      unnamed: notNamed,
      siblingSchool: outside,
      foreignTenant: outside,
      impersonated: notGranted,
      afterRevocation: notNamed,
      ...(method === 'approve' ? { ownDraft: '403 APPROVER_OWN_WORK' } : {}),
    },
  };
};
