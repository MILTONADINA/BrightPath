/**
 * INV-TENANCY-099: feature 77 FR-025 to FR-028 research catalogue rows. The
 * shipped module binds no school-named approver, so its refusal is proven and a
 * test source is bound to that port only.
 *
 * The test-source positives are NOT admitting cases: they control the tenant
 * and school predicates behind the port. Over the real route nobody is admitted.
 */
import * as audit from '../../audit/integrity/audit-legacy-with-fact.helper';
import {
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  RESEARCH_CATALOGUE_APPROVER_FAMILY,
  ResearchCatalogueApproverPort,
  type ResearchCatalogueApproverDecision,
} from '../../university/research-catalogue/research-catalogue-approver.port';
import { ResearchCatalogueController } from '../../university/research-catalogue/research-catalogue.controller';
import { ResearchCatalogueModule } from '../../university/research-catalogue/research-catalogue.module';
import { ResearchCatalogueService } from '../../university/research-catalogue/research-catalogue.service';
import { FakeDb } from '../../university/research-catalogue/research-catalogue.spec-helper';
import {
  answer,
  inModule,
  passRoles,
  personRequest,
} from './G3.3.approver-kit.spec-helper';
import {
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';

const MISSING = '403 RESEARCH.AUTHORITY.MISSING';
const NOT_FOUND = '404 RESOURCE.NOT_FOUND';
const OWN = '70000000-0000-4000-8000-000000000001';
const SIBLING_ROW = '70000000-0000-4000-8000-000000000002';
const FOREIGN_ROW = '70000000-0000-4000-8000-000000000003';
const BODY = {
  family: 'BP-RESEARCH-001',
  profile_version: '2027.9',
  reason: 'Board resolution',
  intent_id: '80000000-0000-4000-8000-000000000001',
};

interface Case {
  tenant?: string;
  school?: string;
  impersonated?: boolean;
  revoked?: boolean;
  target?: string;
  shipped?: boolean;
}

export const proveResearchCatalogue: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireHandler(
    route,
    ResearchCatalogueController,
    'list',
    'activate',
    'revoke',
  );
  const action = route.handler.name;

  const decide = async ({
    tenant = TENANT,
    school = SCHOOL,
    impersonated = false,
    revoked = false,
    target = OWN,
    shipped = false,
  }: Case = {}) => {
    const db = new FakeDb();
    const seed = (id: string, tenant_id: string, organization_id: string) =>
      db.activations.push({
        id,
        tenant_id,
        organization_id,
        family: 'BP-RESEARCH-002',
        profile_version: '2027.1',
        activated_at: db.now,
        activated_by: PERSON,
        reason: 'seed',
        revoked_at: null,
      });
    seed(OWN, TENANT, SCHOOL);
    seed(SIBLING_ROW, TENANT, SIBLING);
    seed(FOREIGN_ROW, FOREIGN, SCHOOL);
    const req = personRequest(route, PERSON, impersonated);
    req.user.tenant_id = tenant;
    // Like the feature 30 adapter, the tenant comes from the request.
    const source: ResearchCatalogueApproverPort = {
      decision: (
        schoolId: string,
        family: string,
        personId: string,
      ): Promise<ResearchCatalogueApproverDecision> =>
        Promise.resolve(
          !revoked &&
            req.user.tenant_id === TENANT &&
            schoolId === SCHOOL &&
            family === RESEARCH_CATALOGUE_APPROVER_FAMILY &&
            personId === PERSON
            ? 'NAMED_APPROVER'
            : 'APPROVER_NOT_NAMED',
        ),
    };
    const module = shipped
      ? await inModule(ResearchCatalogueModule, /ResearchCatalogue/, db, req)
      : undefined;
    const audited = jest
      .spyOn(audit, 'writeAuditWithFact')
      .mockResolvedValue({} as never);
    try {
      const controller = module
        ? await module.resolve<ResearchCatalogueController>(
            ResearchCatalogueController,
          )
        : new ResearchCatalogueController(
            new ResearchCatalogueService(
              db as unknown as PrismaService,
              source,
            ),
          );
      const request = req as never;
      return await answer(async () => {
        await passRoles(route, [], req);
        if (action === 'list') {
          const page = await controller.list(school, {}, request);
          return `ADMIT:${page.items.map((item) => item.id).join(',')}`;
        }
        if (action === 'activate') {
          await controller.activate(school, BODY, request);
          const written = db.activations[db.activations.length - 1];
          return `ADMIT:${String(written.tenant_id)}:${String(written.organization_id)}`;
        }
        await controller.revoke(school, target, BODY, request);
        return `ADMIT:${String(db.revocations[0]?.activation_id)}`;
      });
    } finally {
      audited.mockRestore();
      await module?.close();
    }
  };

  const admitted = {
    list: `ADMIT:${OWN}`,
    activate: `ADMIT:${TENANT}:${SCHOOL}`,
    revoke: `ADMIT:${OWN}`,
  }[action as 'list' | 'activate' | 'revoke'];
  const actual: Record<string, string> = {
    shippedPorts: await decide({ shipped: true }),
    positive: await decide(),
    siblingSchool: await decide({ school: SIBLING }),
    foreignTenant: await decide({ tenant: FOREIGN }),
    impersonated: await decide({ impersonated: true }),
    afterRevocation: await decide({ revoked: true }),
  };
  const expected: Record<string, string> = {
    shippedPorts: MISSING,
    positive: admitted,
    siblingSchool: MISSING,
    foreignTenant: MISSING,
    impersonated: '403 AUTH.IMPERSONATION.DENIED',
    afterRevocation: MISSING,
  };
  if (action === 'revoke') {
    actual.siblingSchoolRow = await decide({ target: SIBLING_ROW });
    actual.foreignTenantRow = await decide({ target: FOREIGN_ROW });
    expected.siblingSchoolRow = NOT_FOUND;
    expected.foreignTenantRow = NOT_FOUND;
  }
  return { actual, expected };
};
