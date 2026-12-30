/**
 * INV-TENANCY-099: feature 47 FR-007 alumni policy rows. This census runs in a
 * release-restricted runtime, where the shipped ports admit no operation: that
 * refusal is proven, with and without a nomination. A test source is bound to
 * the admission, preparer and acting-school ports only; the approver question
 * stays on the shipped binding. The stored-grant side of the shipped binding is
 * proven by alumni/governed-policies/policy-admission.spec.ts.
 *
 * The test-source positives are NOT admitting cases: they control the tenant
 * and school predicates behind the ports.
 */
import {
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import { AlumniModule } from '../../alumni/alumni.module';
import { AlumniCostApprovalController } from '../../alumni/governed-policies/cost-approval.controller';
import { costStream } from '../../alumni/governed-policies/cost-approval-read.helper';
import { AlumniDirectoryDisclosurePolicyController } from '../../alumni/governed-policies/directory-disclosure-policy.controller';
import { ALUMNI_POLICY_AUDIT } from '../../alumni/governed-policies/governed-policy-audit';
import {
  EVIDENCE,
  fixture,
} from '../../alumni/governed-policies/governed-policy.spec-helper';
import { storedReceiptColumns } from '../../alumni/governed-policies/governed-policy-stored';
import {
  ALUMNI_POLICY_PORTS,
  type AlumniPolicyPorts,
} from '../../alumni/governed-policies/governed-policy.ports';
import { EncryptionService } from '../encryption.service';
import {
  answer,
  approverWorld,
  inModule,
  passRoles,
  personRequest,
  type Nomination,
} from './G3.3.approver-kit.spec-helper';
import {
  fromModule,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const ADMIT = `ADMIT:${TENANT}:${SCHOOL}`;
const NOT_GRANTED = '403 ALUMNI_POLICY_SCHOOL_NOT_GRANTED';
const UNNAMED = '400 ALUMNI_POLICY_NAMED_APPROVER_REQUIRED';
const DISABLED = '404 RELEASE.OPERATION.DISABLED';
const APPROVER_ACTIONS = ['publish', 'approve', 'revoke'];

const COST = {
  purpose: 'FUNDRAISING' as const,
  channel: 'SMS' as const,
};

interface Case {
  nomination?: Nomination;
  /** The tenant of the test source row; null binds no test source. */
  source?: string | null;
  author?: string;
  draftSchool?: string;
  impersonated?: boolean;
}

export const proveAlumniPolicy: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  const cost = route.controller === AlumniCostApprovalController;
  if (cost)
    requireHandler(
      route,
      AlumniCostApprovalController,
      'request',
      'revoke',
      'approve',
      'list',
    );
  else
    requireHandler(
      route,
      AlumniDirectoryDisclosurePolicyController,
      'propose',
      'publish',
      'list',
    );
  const action = route.handler.name;
  const family = cost ? 'alumni.cost_owner' : 'alumni.directory_disclosure';
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
  const values = cost
    ? {
        ...COST,
        budgetReference: 'budget-1',
        amountMinor: '250000',
        currency: 'KES',
        expiresAt: null,
      }
    : {
        minCohort: 10,
        mode: 'DENY' as const,
        effectiveFrom: tomorrow,
        effectiveUntil: null,
      };

  const decide = async ({
    nomination = 'here',
    source = TENANT,
    author = OTHER,
    draftSchool = SCHOOL,
    impersonated = false,
  }: Case = {}) => {
    const f = fixture();
    const w = approverWorld(family, nomination);
    // The writing transaction also answers the approver question.
    Object.assign(f.db, {
      organizations: w.db.organizations,
      profiles: w.db.profiles,
      user_roles: w.db.user_roles,
      access_grants: w.db.access_grants,
      access_grant_revocations: w.db.access_grant_revocations,
      access_duty_conflicts: w.db.access_duty_conflicts,
      platform_grant_revocations: w.db.platform_grant_revocations,
      $queryRaw: w.db.$queryRaw,
    });
    const seed = (id: string, school: string, operation: string) =>
      f.receipts.push({
        id,
        tenant_id: TENANT,
        organization_id: school,
        operation,
        stream:
          operation === 'COST_APPROVE'
            ? costStream(COST.purpose, COST.channel)
            : 'seeded-draft:' + id,
        version_no: 1,
        actor_id: author,
        subject_id: author,
        target_id: 'row-0',
        ...storedReceiptColumns(values),
        reason: 'seed',
        evidence_ref: 'seed',
        provenance: 'seed',
        intent_id: `seed-${id}`,
        intent_digest: 'seed',
        created_at: new Date(),
      });
    const drafted = cost ? 'COST_REQUEST' : 'DIRECTORY_PROPOSE';
    if (action === 'publish' || action === 'approve')
      seed('draft-1', draftSchool, drafted);
    if (action === 'revoke') seed('draft-1', draftSchool, 'COST_APPROVE');
    if (action === 'list') {
      seed('own-school', SCHOOL, drafted);
      seed('sibling-school', SIBLING, drafted);
    }
    const seeded = f.receipts.length;
    const req = personRequest(route, PERSON, impersonated);
    const module = await inModule(
      AlumniModule,
      /Alumni|ALUMNI|NamedApprover|NAMED_APPROVER/,
      w.prisma,
      req,
      [EncryptionService],
    );
    try {
      const shipped =
        await module.resolve<AlumniPolicyPorts>(ALUMNI_POLICY_PORTS);
      const held = (tenantId: string, userId: string) =>
        tenantId === source && userId === PERSON;
      const ports: AlumniPolicyPorts =
        source === null
          ? shipped
          : {
              ...shipped,
              admitted: () => Promise.resolve(true),
              actingOrganizationId: (tenantId, userId) =>
                Promise.resolve(held(tenantId, userId) ? SCHOOL : null),
              canPreparePolicy: (actor) =>
                Promise.resolve(held(actor.tenantId, actor.userId)),
            };
      const controller = await fromModule<
        AlumniCostApprovalController | AlumniDirectoryDisclosurePolicyController
      >(
        cost
          ? AlumniCostApprovalController
          : AlumniDirectoryDisclosurePolicyController,
        f.prisma,
        [
          { provide: ALUMNI_POLICY_PORTS, useValue: ports },
          { provide: ALUMNI_POLICY_AUDIT, useValue: f.audit },
        ],
      );
      const decision = { ...EVIDENCE, intentId: 'idem-1', expectedVersion: 0 };
      // A school named by the caller is never read: the port decides it.
      const body = {
        ...EVIDENCE,
        ...values,
        organization_id: SIBLING,
      };
      const request = req as never;
      const run = (): Promise<unknown> => {
        if (controller instanceof AlumniCostApprovalController) {
          if (action === 'list') return controller.list(request, {});
          if (action === 'request')
            return controller.request(request, body as never);
          if (action === 'approve')
            return controller.approve(request, 'draft-1', decision);
          return controller.revoke(request, {
            ...decision,
            ...COST,
            expectedVersion: 1,
          });
        }
        if (action === 'list') return controller.list(request, {});
        if (action === 'propose')
          return controller.propose(request, body as never);
        return controller.publish(request, 'draft-1', decision);
      };
      return await answer(async () => {
        await passRoles(route, [], req);
        const result = await run();
        if (action === 'list') {
          const page = result as { data: { id: string }[] };
          return `ADMIT:${page.data.map((row) => row.id).join(',')}`;
        }
        const written = f.receipts[seeded];
        return `ADMIT:${String(written?.tenant_id)}:${String(written?.organization_id)}`;
      });
    } finally {
      await module.close();
    }
  };

  const admitted = action === 'list' ? 'ADMIT:own-school' : ADMIT;
  const actual: Record<string, string> = {
    shippedPorts: await decide({ source: null }),
    shippedPortsNoGrant: await decide({ source: null, nomination: 'none' }),
    positive: await decide(),
    foreignTenant: await decide({ source: FOREIGN }),
    impersonated: await decide({ impersonated: true }),
  };
  const expected: Record<string, string> = {
    shippedPorts: DISABLED,
    shippedPortsNoGrant: NOT_GRANTED,
    positive: admitted,
    foreignTenant: NOT_GRANTED,
    // No grant is read for an impersonated subject (FR-025).
    impersonated: NOT_GRANTED,
  };
  if (APPROVER_ACTIONS.includes(action)) {
    actual.unnamed = await decide({ nomination: 'none' });
    actual.namedInSiblingSchool = await decide({ nomination: 'elsewhere' });
    actual.namedInForeignTenant = await decide({ nomination: 'foreign' });
    actual.afterRevocation = await decide({ nomination: 'revoked' });
    Object.assign(expected, {
      unnamed: UNNAMED,
      namedInSiblingSchool: UNNAMED,
      namedInForeignTenant: UNNAMED,
      afterRevocation: UNNAMED,
    });
  }
  if (action === 'publish' || action === 'approve') {
    actual.ownWork = await decide({ author: PERSON });
    actual.siblingSchoolDraft = await decide({ draftSchool: SIBLING });
    expected.ownWork = '400 ALUMNI_POLICY_SELF_APPROVAL';
    expected.siblingSchoolDraft = '404 RESOURCE.NOT_FOUND';
  }
  return { actual, expected };
};
