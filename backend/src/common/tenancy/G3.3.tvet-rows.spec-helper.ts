/**
 * INV-TENANCY-099: the feature 91 FR-022 and feature 92 FR-018 routes are
 * LABEL-GATED: RolesGuard authorizes them from a user_roles row, so a holder
 * of stored grants only is refused. These rows claim no admission; they prove
 * refusals. A label row appears only where the label is what is being judged.
 * The approver behaviour of review is proved in tvet.module.approvers.spec.ts.
 */
import type { Type } from '@nestjs/common';
import {
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { TvetGovernedProducersService } from '../../tvet/competency/tvet-governed-producers.service';
import {
  grant,
  record,
} from '../../tvet/competency/tvet-governed-records.spec-helper';
import { TvetAssessorQualificationController } from '../../tvet/tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from '../../tvet/tvet-placement-record.controller';
import { TvetRuleRequestController } from '../../tvet/tvet-competency-rule-request.controller';
import { TvetInvalidationRequestController } from '../../tvet/tvet-outcome-invalidation-request.controller';
import { TvetModule } from '../../tvet/tvet.module';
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
  reflector,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/** RolesGuard's refusal carries the registered code. */
const NOT_PERMITTED = '403 OPERATION.NOT_PERMITTED';
/** A case that got past every check: no row expects it. */
const REACHED = 'REACHED';

type TvetController =
  | TvetAssessorQualificationController
  | TvetPlacementRecordController
  | TvetRuleRequestController
  | TvetInvalidationRequestController;

function controllerOf(route: Parameters<Prover>[0]): {
  controller: Type<TvetController>;
  family: string;
  draft: { input: { intentId: string } };
} {
  const draft = { input: { intentId: grant().input.intentId } };
  if (route.controller === TvetRuleRequestController)
    return {
      controller: TvetRuleRequestController,
      family: 'competency_rule_versions',
      draft,
    };
  if (route.controller === TvetInvalidationRequestController)
    return {
      controller: TvetInvalidationRequestController,
      family: 'competency_outcome_invalidations',
      draft,
    };
  return route.controller === TvetPlacementRecordController
    ? {
        controller: TvetPlacementRecordController,
        family: 'placement_records',
        draft: record(),
      }
    : {
        controller: TvetAssessorQualificationController,
        family: 'competency_assessor_qualifications',
        draft: grant(),
      };
}

function roleRow(route: Parameters<Prover>[0]) {
  const role = reflector.get<string[]>(ROLES_KEY, route.handler)?.[0];
  if (!role) throw new Error(`${route.binding}: no role is declared`);
  return (tenant_id: string) => ({
    user_id: PERSON,
    tenant_id,
    role,
    organization_id: SCHOOL,
  });
}

/** Create and list: RolesGuard, then the service's one-school resolution. */
export const proveTvetRequest: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  const { controller: type } = controllerOf(route);
  requireHandler(route, type, 'submit', 'list');
  const creating = route.handler.name === 'submit';
  const prisma = {
    organizations: schoolDirectory(),
    staff: table([], []),
  };
  const controller = await fromModule(type, prisma, [
    TvetGovernedProducersService,
  ]);
  const role = roleRow(route);
  const decide = (
    rows: Record<string, unknown>[],
    organization_id: string,
    own: 'true' | 'false' = 'true',
  ) =>
    answer(async () => {
      const req = personRequest(route, PERSON);
      await passRoles(route, rows, req);
      if (creating)
        await controller.submit(
          { organization_id, intent_id: 'intent-1' } as never,
          req,
        );
      else await controller.list({ organization_id, own }, req);
      return REACHED;
    });
  const actual: Record<string, string> = {
    grantOnlyHolder: await decide([], SCHOOL),
    labelOfAForeignTenant: await decide([role(FOREIGN)], SCHOOL),
    labelNamingASiblingSchool: await decide([role(TENANT)], SIBLING),
  };
  const expected: Record<string, string> = {
    grantOnlyHolder: NOT_PERMITTED,
    labelOfAForeignTenant: NOT_PERMITTED,
    labelNamingASiblingSchool: '404',
  };
  if (creating) {
    actual.labelWithNoStaffRecord = await decide([role(TENANT)], SCHOOL);
    expected.labelWithNoStaffRecord = '404';
  } else {
    actual.labelReadingEveryRequest = await decide(
      [role(TENANT)],
      SCHOOL,
      'false',
    );
    expected.labelReadingEveryRequest = '403 PRODUCER.NAMED_APPROVER.REQUIRED';
  }
  return { actual, expected };
};

interface Review {
  state: Nomination;
  labelled?: boolean;
  author?: string;
  school?: string;
  impersonated?: boolean;
}

/** Review: the label gate, then the school-named approver, never the author. */
export const proveTvetReview: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  const { controller: type, family, draft } = controllerOf(route);
  requireHandler(route, type, 'review');
  const role = roleRow(route);
  const decide = async ({
    state,
    labelled = true,
    author = OTHER,
    school = SCHOOL,
    impersonated = false,
  }: Review) => {
    // The two FR-017 families are named under their own approver families.
    const w = approverWorld(
      family === 'competency_rule_versions'
        ? 'tvet.competency_rules'
        : family === 'competency_outcome_invalidations'
          ? 'tvet.evidence_invalidation'
          : family,
      state,
    );
    const row = {
      id: draft.input.intentId,
      family,
      author_id: author,
      payload: {},
      request_digest: 'digest-1',
      decision: null,
      review_id: null,
    };
    const clock = w.db.$queryRaw.getMockImplementation();
    w.db.$queryRaw.mockImplementation((sql) => {
      const text = Array.isArray(sql) ? '' : (sql?.text ?? '');
      const values = sql && !Array.isArray(sql) ? sql.values : [];
      if (text.includes('FROM public.tvet_producer_submissions s'))
        return Promise.resolve(
          (values[0] === TENANT && values[1] === SCHOOL && values[2] === row.id
            ? [row]
            : []) as never,
        );
      if (!clock) throw new Error('the grant double lost its clock');
      return clock(sql);
    });
    const directory = schoolDirectory();
    const grantSchool = w.db.organizations.findFirst.getMockImplementation();
    if (!grantSchool) throw new Error('the grant double lost its schools');
    w.db.organizations.findFirst.mockImplementation((args) =>
      args.where && 'schools' in args.where
        ? (directory.findFirst({ where: args.where }) as Promise<never>)
        : grantSchool(args),
    );
    const req = personRequest(route, PERSON, impersonated);
    const module = await inModule(
      TvetModule,
      /Tvet|TVET|NamedApprover|NAMED_APPROVER/,
      w.prisma,
      req,
    );
    try {
      return await answer(async () => {
        await passRoles(route, labelled ? [role(TENANT)] : [], req);
        const controller = await module.resolve<TvetController>(type);
        await controller.review(
          row.id,
          {
            organization_id: school,
            intent_id: '00000000-0000-4000-8000-0000000000aa',
            decision: 'reject',
            reason: 'Checked',
            evidence_ref: 'review-evidence',
          },
          req,
        );
        return REACHED;
      });
    } finally {
      await module.close();
    }
  };
  const unnamed = '403 PRODUCER.NAMED_APPROVER.REQUIRED';
  return {
    actual: {
      grantOnlyNamedApprover: await decide({ state: 'here', labelled: false }),
      labelHolderOwnWork: await decide({ state: 'here', author: PERSON }),
      labelHolderNotNamed: await decide({ state: 'none' }),
      namedInASiblingSchool: await decide({ state: 'elsewhere' }),
      requestOfASiblingSchool: await decide({ state: 'here', school: SIBLING }),
      namedInAForeignTenant: await decide({ state: 'foreign' }),
      impersonated: await decide({ state: 'here', impersonated: true }),
      nominationRevoked: await decide({ state: 'revoked' }),
    },
    expected: {
      grantOnlyNamedApprover: NOT_PERMITTED,
      labelHolderOwnWork: '403 PRODUCER.SELF_APPROVAL.REFUSED',
      labelHolderNotNamed: unnamed,
      namedInASiblingSchool: unnamed,
      requestOfASiblingSchool: '404',
      namedInAForeignTenant: unnamed,
      impersonated: unnamed,
      nominationRevoked: unnamed,
    },
  };
};
