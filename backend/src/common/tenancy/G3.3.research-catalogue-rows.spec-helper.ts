/** INV-TENANCY-099: the school research catalogue, decided inside the service. */
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { ResearchCatalogueApproverPort } from '../../university/research-catalogue/research-catalogue-approver.port';
import { ResearchCatalogueController } from '../../university/research-catalogue/research-catalogue.controller';
import { ResearchCatalogueService } from '../../university/research-catalogue/research-catalogue.service';
import {
  APPROVER,
  FakeDb,
  OTHER_SCHOOL,
  OTHER_TENANT,
  SCHOOL,
  TENANT,
  intent,
} from '../../university/research-catalogue/research-catalogue.spec-helper';
import { ErrorCode } from '../errors/error-codes';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

interface Attempt {
  tenant?: string;
  school?: string;
  person?: string;
  impersonated?: boolean;
  withdrawn?: boolean;
}

const OTHER_PERSON = '88888888-8888-4888-8888-888888888888';

/**
 * The approver port takes a school and a person, never a tenant, so the tenant
 * boundary is the data predicate: `home` counts what the answer read or changed
 * in the seeded tenant and school.
 */
export const proveResearchCatalogue: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, RolesGuard);
  requireHandler(
    route,
    ResearchCatalogueController,
    'list',
    'draft',
    'activate',
    'revoke',
  );
  const name = route.handler.name;
  const decide = async (attempt: Attempt = {}) => {
    const db = new FakeDb();
    db.activations.push({
      id: intent(1),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      family: 'SEEDED',
      profile_version: '1',
      activated_at: new Date('2027-01-01T00:00:00Z'),
      activated_by: APPROVER,
      reason: 'seeded',
      revoked_at: null,
    });
    // Another person's newest draft in both tenants: what is missing below is
    // the named approver or the school, never the draft.
    for (const tenant_id of [TENANT, OTHER_TENANT])
      db.drafts.push({
        id: intent(tenant_id === TENANT ? 11 : 12),
        tenant_id,
        organization_id: SCHOOL,
        family: 'thesis',
        profile_version: '2027.1',
        reason: 'seeded',
        drafted_by: OTHER_PERSON,
        intent_id: intent(tenant_id === TENANT ? 13 : 14),
      });
    Object.assign(db, {
      audit_logs: { create: () => Promise.resolve({}) },
      audit_facts: {
        findFirst: () => Promise.resolve(null),
        create: ({ data }: { data: object }) => Promise.resolve(data),
      },
    });
    const controller = await fromModule(ResearchCatalogueController, db, [
      ResearchCatalogueService,
      {
        provide: ResearchCatalogueApproverPort,
        useValue: {
          decision: (school: string, _family: string, person: string) =>
            Promise.resolve(
              !attempt.withdrawn && school === SCHOOL && person === APPROVER
                ? 'NAMED_APPROVER'
                : 'APPROVER_NOT_NAMED',
            ),
          requireNamedApproverForWork: (
            _school: string,
            _family: string,
            person: string,
            authors: readonly string[],
          ) =>
            authors.length && !authors.includes(person)
              ? Promise.resolve()
              : Promise.reject(new Error('independent author required')),
        },
      },
    ]);
    const req = {
      user: {
        sub: attempt.person ?? APPROVER,
        tenant_id: attempt.tenant ?? TENANT,
        sessionId: 'session',
        ...(attempt.impersonated ? { actorSub: OTHER_PERSON } : {}),
      },
      headers: {},
    };
    const school = attempt.school ?? SCHOOL;
    const args: Record<string, unknown[]> = {
      list: [school, {}, req],
      draft: [
        school,
        {
          family: 'thesis',
          profile_version: '2027.2',
          reason: 'Board resolution',
          intent_id: intent(4),
        },
        req,
      ],
      activate: [
        school,
        {
          family: 'thesis',
          profile_version: '2027.1',
          reason: 'Board resolution',
          intent_id: intent(2),
        },
        req,
      ],
      revoke: [
        school,
        intent(1),
        { reason: 'Board resolution', intent_id: intent(3) },
        req,
      ],
    };
    const home = (rows: Record<string, unknown>[]) =>
      rows.filter((r) => r.tenant_id === TENANT && r.organization_id === SCHOOL)
        .length;
    let listed = 0;
    return outcome(
      async () => {
        const result = (await Reflect.apply(
          route.handler,
          controller,
          args[name],
        )) as { items?: unknown[] };
        listed = result.items?.length ?? 0;
      },
      () =>
        `ADMIT home:${
          name === 'list'
            ? listed
            : name === 'draft'
              ? home(db.drafts) - 1
              : name === 'activate'
                ? home(db.activations) - 1
                : home(db.revocations)
        }`,
    );
  };
  const refused = `403 ${ErrorCode.RESEARCH_AUTHORITY_MISSING}`;
  const actual: Record<string, string> = {
    positive: await decide(),
    siblingSchool: await decide({ school: OTHER_SCHOOL }),
    otherPerson: await decide({ person: OTHER_PERSON }),
    impersonated: await decide({ impersonated: true }),
    afterWithdrawal: await decide({ withdrawn: true }),
    foreignTenant: await decide({ tenant: OTHER_TENANT }),
  };
  return {
    actual,
    expected: {
      positive: 'ADMIT home:1',
      siblingSchool: refused,
      otherPerson: refused,
      impersonated: '403 AUTH.IMPERSONATION.DENIED',
      afterWithdrawal: refused,
      foreignTenant:
        name === 'revoke'
          ? `404 ${ErrorCode.RESOURCE_NOT_FOUND}`
          : 'ADMIT home:0',
    },
  };
};
