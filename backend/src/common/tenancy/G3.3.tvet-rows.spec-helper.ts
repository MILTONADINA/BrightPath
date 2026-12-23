/**
 * INV-TENANCY-099: feature 91 FR-022 and feature 92 FR-018 rows. A request is
 * drafted and listed inside one school; a review is decided by the person that
 * school named, who is never its author.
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
import { ROLES_KEY } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import * as submission from '../../tvet/competency/tvet-producer-submission.helper';
import { TvetGovernedProducersService } from '../../tvet/competency/tvet-governed-producers.service';
import {
  grant,
  record,
} from '../../tvet/competency/tvet-governed-records.spec-helper';
import { TvetAssessorQualificationController } from '../../tvet/tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from '../../tvet/tvet-placement-record.controller';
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
import type { Type } from '@nestjs/common';

/** RolesGuard's refusal carries the registered code. */
const NOT_PERMITTED = '403 OPERATION.NOT_PERMITTED';
const ADMIT = `ADMIT:${TENANT}:${SCHOOL}:${PERSON}`;

type TvetController =
  TvetAssessorQualificationController | TvetPlacementRecordController;

function controllerOf(route: Parameters<Prover>[0]): {
  controller: Type<TvetController>;
  family: string;
  draft: ReturnType<typeof grant>;
} {
  return route.controller === TvetPlacementRecordController
    ? ({
        controller: TvetPlacementRecordController,
        family: 'placement_records',
        draft: record(),
      } as const)
    : ({
        controller: TvetAssessorQualificationController,
        family: 'competency_assessor_qualifications',
        draft: grant(),
      } as const);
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
  const staff: Record<string, unknown>[] = [];
  let effect = '';
  const tx = {
    $queryRaw: (sql: { values: unknown[] }) => {
      effect = `ADMIT:${String(sql.values[0])}:${String(sql.values[1])}:${String(sql.values[4])}`;
      return Promise.resolve([]);
    },
  };
  const prisma = {
    organizations: schoolDirectory(),
    staff: table(staff, []),
    $transaction: (work: (client: typeof tx) => unknown) => work(tx),
  };
  const spy = jest
    .spyOn(submission, 'submitProducerRequest')
    .mockImplementation((_store, ctx) => {
      effect = `ADMIT:${ctx.tenantId}:${ctx.organizationId}:${ctx.actorId}`;
      return Promise.resolve({} as never);
    });
  try {
    const controller = await fromModule<
      TvetAssessorQualificationController | TvetPlacementRecordController
    >(type, prisma, [TvetGovernedProducersService]);
    const role = roleRow(route);
    const rows = [role(TENANT)];
    const decide = (organization_id: string, own: 'true' | 'false' = 'true') =>
      answer(async () => {
        effect = '';
        const req = personRequest(route, PERSON);
        await passRoles(route, rows, req);
        if (creating)
          await controller.submit(
            { organization_id, intent_id: 'intent-1' } as never,
            req,
          );
        else await controller.list({ organization_id, own }, req);
        return effect;
      });
    staff.push({
      id: 'staff-1',
      user_id: PERSON,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    });
    const actual: Record<string, string> = {
      positive: await decide(SCHOOL),
      siblingSchool: await decide(SIBLING),
    };
    if (creating) {
      const kept = staff.splice(0);
      actual.noStaffRecord = await decide(SCHOOL);
      staff.push(...kept);
    } else actual.everyoneElsesRequests = await decide(SCHOOL, 'false');
    rows.splice(0, rows.length, role(FOREIGN));
    actual.foreignTenant = await decide(SCHOOL);
    rows.splice(0, rows.length, role(TENANT));
    actual.beforeRevocation = await decide(SCHOOL);
    rows.splice(0);
    actual.afterRevocation = await decide(SCHOOL);
    return {
      actual,
      expected: {
        positive: ADMIT,
        siblingSchool: '404',
        ...(creating
          ? { noStaffRecord: '404' }
          : {
              everyoneElsesRequests: '403 PRODUCER.NAMED_APPROVER.REQUIRED',
            }),
        foreignTenant: NOT_PERMITTED,
        beforeRevocation: ADMIT,
        afterRevocation: NOT_PERMITTED,
      },
    };
  } finally {
    spy.mockRestore();
  }
};

interface Review {
  state: Nomination;
  author?: string;
  school?: string;
  impersonated?: boolean;
}

/** Review: the shipped school-named approver binding, never the author. */
export const proveTvetReview: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  const { controller: type, family, draft } = controllerOf(route);
  requireHandler(route, type, 'review');
  const role = roleRow(route);
  const decide = async ({
    state,
    author = OTHER,
    school = SCHOOL,
    impersonated = false,
  }: Review) => {
    const w = approverWorld(family, state);
    const row = {
      id: draft.input.intentId,
      family,
      author_id: author,
      payload: JSON.parse(
        JSON.stringify({ ...draft.input, authorId: author }),
      ) as unknown,
      request_digest: 'digest-1',
      decision: null,
      review_id: null,
    };
    let effect = '';
    const clock = w.db.$queryRaw.getMockImplementation();
    w.db.$queryRaw.mockImplementation((sql) => {
      const text = Array.isArray(sql) ? '' : (sql?.text ?? '');
      const values = sql && !Array.isArray(sql) ? sql.values : [];
      const answers = (found: unknown[]) => Promise.resolve(found as never);
      if (text.includes('FROM public.tvet_producer_submissions s'))
        return answers(
          values[0] === TENANT && values[1] === SCHOOL && values[2] === row.id
            ? [row]
            : [],
        );
      if (text.includes('INSERT INTO public.tvet_producer_reviews')) {
        effect = `ADMIT:${String(values[1])}:${String(values[2])}:${String(values[4])}`;
        return answers([{ id: values[0], submission_id: row.id }]);
      }
      if (text.includes('FROM public.tvet_producer_reviews'))
        return answers([]);
      if (text.includes('FROM public.staff'))
        return answers([{ user_id: null, deleted_at: null }]);
      if (text.includes('FROM public.industry_attachments'))
        return answers([{ site_partner_id: null, profile_id: null }]);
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
        await passRoles(route, [role(TENANT)], req);
        const controller = await module.resolve<
          TvetAssessorQualificationController | TvetPlacementRecordController
        >(type);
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
        return effect;
      });
    } finally {
      await module.close();
    }
  };
  const unnamed = '403 PRODUCER.NAMED_APPROVER.REQUIRED';
  return {
    actual: {
      positive: await decide({ state: 'here' }),
      ownWork: await decide({ state: 'here', author: PERSON }),
      unnamed: await decide({ state: 'none' }),
      namedInSiblingSchool: await decide({ state: 'elsewhere' }),
      siblingSchool: await decide({ state: 'here', school: SIBLING }),
      foreignTenant: await decide({ state: 'foreign' }),
      impersonated: await decide({ state: 'here', impersonated: true }),
      afterRevocation: await decide({ state: 'revoked' }),
    },
    expected: {
      positive: ADMIT,
      ownWork: '403 PRODUCER.SELF_APPROVAL.REFUSED',
      unnamed,
      namedInSiblingSchool: unnamed,
      siblingSchool: '404',
      foreignTenant: unnamed,
      impersonated: unnamed,
      afterRevocation: unnamed,
    },
  };
};
