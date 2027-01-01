import { ContextIdFactory } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { approverOperation } from '../../approver-grants/approver-families';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { BillingModule } from '../../billing/billing.module';
import {
  SubjectCatalogueDraftGuard,
  SubjectCataloguePublishGuard,
  SubjectCatalogueReadGuard,
} from '../../billing/subject-catalogue.guards';
import {
  buildProgressionPolicyWorld,
  policySnapshotFor,
  type PolicyPerson,
} from '../../learner-membership/testing/progression-policy-world';
import { PrismaService } from '../../prisma/prisma.service';
import { listed } from '../../ux-journeys/grant-rows.spec-helper';
import { SchoolDutyFactorGuard } from '../guards/school-duty-factor.guard';
import { outcome, requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

/** STRUCT-SUBJ-005/006: exercise the compiled route's actual school guard. */
export const proveSubjectDesignation: Prover = async (route) => {
  const method = route.handler.name;
  const guard =
    method === 'draft'
      ? SubjectCatalogueDraftGuard
      : method === 'publish'
        ? SubjectCataloguePublishGuard
        : SubjectCatalogueReadGuard;
  requireGuard(route, SupabaseGuard);
  requireGuard(route, guard);
  if (method !== 'list') requireGuard(route, SchoolDutyFactorGuard);
  const p = buildProgressionPolicyWorld({ grantOnly: true });
  const { prisma, ids } = p.world;
  const holder = p.person();
  const sibling = p.person(ids.tenant, ids.sibling);
  const foreign = p.person(p.otherTenant, p.otherTenantSchool);
  const operation =
    method === 'publish'
      ? approverOperation('academic.subject_catalogue')
      : method === 'draft'
        ? 'academic.subject.write'
        : 'academic.subject.read';
  for (const person of [holder, sibling, foreign]) {
    if (!person.schoolId) throw new Error('missing fixture school');
    p.grantRow(person, person.schoolId, { operations: [operation] });
  }
  Object.assign(prisma, {
    access_grants: listed(prisma.rows('access_grants')),
  });
  const moduleRef = await Test.createTestingModule({ imports: [BillingModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .compile();
  const ask = (person: PolicyPerson, support = false) =>
    outcome(async () => {
      const scope = { organization_id: ids.school };
      const request = {
        user: {
          sub: person.id,
          tenant_id: person.tenantId,
          ...(support ? { actorSub: sibling.id } : {}),
        },
        body: scope,
        query: scope,
      };
      attachSnapshot(request, policySnapshotFor(person));
      const context = ContextIdFactory.create();
      moduleRef.registerRequestByContextId(request, context);
      const instance = await moduleRef.resolve<
        | SubjectCatalogueReadGuard
        | SubjectCatalogueDraftGuard
        | SubjectCataloguePublishGuard
      >(guard, context);
      return instance.canActivate(new ExecutionContextHost([request]));
    });
  try {
    return {
      actual: {
        holder: await ask(holder),
        label: await ask(p.labelOnly()),
        sibling: await ask(sibling),
        foreign: await ask(foreign),
        support: await ask(holder, true),
      },
      expected: {
        holder: 'ADMIT',
        label: '403',
        sibling: '403',
        foreign: method === 'publish' ? '404' : '403',
        support: '403',
      },
    };
  } finally {
    await moduleRef.close();
  }
};
