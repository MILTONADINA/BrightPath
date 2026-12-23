/**
 * INV-TENANCY-099: feature 49 FR-018 wire prerequisite rows. The shipped
 * activation guard and release binding refuse, so both refusals are proven and
 * test sources are bound to them only. The approver question of publish stays
 * on the shipped binding.
 */
import {
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import { UserRole } from '../../auth/roles.decorator';
import { AlumniOutcomesActivationGuard } from '../../alumni-outcomes/alumni-outcomes-activation.guard';
import * as register from '../../alumni-outcomes/alumni-outcomes-register';
import { AlumniOutcomesModule } from '../../alumni-outcomes/alumni-outcomes.module';
import { AlumniWirePrerequisitesController } from '../../alumni-outcomes/alumni-wire-prerequisites.controller';
import { AlumniWirePrerequisitesService } from '../../alumni-outcomes/alumni-wire-prerequisites.service';
import {
  NAMED_EVIDENCE_APPROVER,
  NoEvidenceReleaseAdmission,
  type NamedEvidenceApprover,
} from '../../alumni-outcomes/governed-evidence/evidence-contract';
import * as capabilities from '../capabilities/alumni-outcomes.capabilities';
import { prismaClientDouble } from '../testing/prisma-double.spec-helper';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  answer,
  approverWorld,
  inModule,
  passRoles,
  personRequest,
  schoolDirectory,
  type Nomination,
} from './G3.3.approver-kit.spec-helper';
import {
  fromModule,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const ADMIT = `ADMIT:${TENANT}:${SCHOOL}`;

interface Case {
  nomination?: Nomination;
  school?: string;
  roleTenant?: string | null;
  author?: string;
  draftSchool?: string;
  impersonated?: boolean;
  /** 'register' keeps the shipped activation, 'release' the shipped admission. */
  shipped?: 'register' | 'release';
}

export const proveWirePrerequisite: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireGuard(route, AlumniOutcomesActivationGuard);
  requireHandler(
    route,
    AlumniWirePrerequisitesController,
    'draft',
    'list',
    'publish',
  );
  const action = route.handler.name;

  const decide = async ({
    nomination = 'here',
    school = SCHOOL,
    roleTenant = TENANT,
    author = OTHER,
    draftSchool = SCHOOL,
    impersonated = false,
    shipped,
  }: Case = {}) => {
    const stored = (id: string, organization_id: string) => ({
      id,
      tenant_id: TENANT,
      organization_id,
      family: 'WIRE_PREREQUISITE',
      submitted_by: author,
      subject_key: 'KE:KES',
      payload: {},
      expires_at: new Date(Date.now() + 86_400_000),
    });
    const submissions = table(
      action === 'list'
        ? [stored('own-school', SCHOOL), stored('sibling-school', SIBLING)]
        : action === 'publish'
          ? [stored('draft-1', draftSchool)]
          : [],
      [],
    );
    // A stored publication of the draft: publish replays it after every check.
    const publications = table(
      action === 'publish'
        ? [
            {
              id: 'pub-1',
              tenant_id: TENANT,
              organization_id: SCHOOL,
              submission_id: 'draft-1',
              version: 1,
            },
          ]
        : [],
      [],
    );
    const tx = {
      alumni_evidence_submissions: submissions,
      alumni_evidence_publications: publications,
      audit_logs: table([], []),
    };
    const prisma = prismaClientDouble({
      ...tx,
      organizations: schoolDirectory(),
      $transaction: (step: (client: typeof tx) => unknown) =>
        Promise.resolve(step(tx)),
    });
    const w = approverWorld('WIRE_PREREQUISITE', nomination);
    const req = personRequest(route, PERSON, impersonated);
    const module = await inModule(
      AlumniOutcomesModule,
      /Alumni|ALUMNI|Evidence|EVIDENCE|NamedApprover|NAMED_APPROVER/,
      w.prisma,
      req,
    );
    const spies =
      shipped === 'register'
        ? []
        : [
            jest.spyOn(register, 'rowActivationBlockers').mockReturnValue([]),
            jest
              .spyOn(capabilities, 'rolesHoldAlumniOutcomesCapability')
              .mockImplementation((roles) => (roles ?? []).length > 0),
          ];
    try {
      const approvers = await module.resolve<NamedEvidenceApprover>(
        NAMED_EVIDENCE_APPROVER,
      );
      const service = new AlumniWirePrerequisitesService(
        prisma,
        approvers,
        shipped === 'release'
          ? new NoEvidenceReleaseAdmission()
          : { isAdmitted: () => Promise.resolve(true) },
      );
      const controller = await fromModule(
        AlumniWirePrerequisitesController,
        prisma,
        [{ provide: AlumniWirePrerequisitesService, useValue: service }],
      );
      const gate = await fromModule(AlumniOutcomesActivationGuard, prisma);
      const rows =
        roleTenant === null
          ? []
          : [
              {
                user_id: PERSON,
                tenant_id: roleTenant,
                role: UserRole.ADMIN,
                organization_id: SCHOOL,
              },
            ];
      return await answer(async () => {
        await passRoles(route, rows, req);
        gate.canActivate(routeContext(route, req));
        const request = req as never;
        if (action === 'list') {
          const page = await controller.list(
            { organization_id: school },
            request,
          );
          return `ADMIT:${page.data.map((row) => row.id).join(',')}`;
        }
        if (action === 'publish') {
          await controller.publish(
            'draft-1',
            { organization_id: school },
            request,
          );
          return ADMIT;
        }
        await controller.draft(
          {
            organization_id: school,
            intent_id: '00000000-0000-4000-8000-0000000000bb',
            policy_version_ref: 'policy-1',
            reason: 'Verified with the bank',
            country_code: 'KE',
            currency: 'KES',
            account_ownership_ref: 'ownership-1',
            compliance_ref: 'compliance-1',
            fees_fx_ref: 'fees-1',
            callback_reconciliation_ref: 'callback-1',
            refund_recovery_ref: 'refund-1',
            verified_at: new Date(Date.now() - 86_400_000).toISOString(),
            valid_until: new Date(Date.now() + 86_400_000).toISOString(),
          },
          request,
        );
        const [written] = submissions.rows;
        return `ADMIT:${String(written.tenant_id)}:${String(written.organization_id)}`;
      });
    } finally {
      spies.forEach((spy) => spy.mockRestore());
      await module.close();
    }
  };

  const admitted = action === 'list' ? 'ADMIT:own-school' : ADMIT;
  const actual: Record<string, string> = {
    shippedRegister: await decide({ shipped: 'register' }),
    shippedRelease: await decide({ shipped: 'release' }),
    positive: await decide(),
    siblingSchool: await decide({ school: SIBLING }),
    foreignTenant: await decide({ roleTenant: FOREIGN }),
    afterRevocation: await decide({ roleTenant: null }),
  };
  const expected: Record<string, string> = {
    shippedRegister: '404 RELEASE.OPERATION.DISABLED',
    shippedRelease: '503 ALUMNI.EVIDENCE.RELEASE_DISABLED',
    positive: admitted,
    siblingSchool: '403',
    foreignTenant: '403 OPERATION.NOT_PERMITTED',
    afterRevocation: '403 OPERATION.NOT_PERMITTED',
  };
  if (action === 'publish') {
    const unnamed = '403 ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED';
    actual.ownWork = await decide({ author: PERSON });
    actual.unnamed = await decide({ nomination: 'none' });
    actual.namedInSiblingSchool = await decide({ nomination: 'elsewhere' });
    actual.namedInForeignTenant = await decide({ nomination: 'foreign' });
    actual.approverRevoked = await decide({ nomination: 'revoked' });
    actual.impersonated = await decide({ impersonated: true });
    actual.siblingSchoolDraft = await decide({ draftSchool: SIBLING });
    Object.assign(expected, {
      ownWork: '403 ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED',
      unnamed,
      namedInSiblingSchool: unnamed,
      namedInForeignTenant: unnamed,
      approverRevoked: unnamed,
      impersonated: unnamed,
      siblingSchoolDraft: '503 ALUMNI.EVIDENCE.UNAVAILABLE',
    });
  }
  return { actual, expected };
};
