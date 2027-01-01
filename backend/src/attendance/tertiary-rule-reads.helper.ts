import { departmentInSchool } from '../institution-rules/academic-programme.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  TertiaryRuleListQueryDto,
  TertiarySchoolPageQueryDto,
} from './dto/tertiary-rule-lifecycle.dto';
import {
  tertiaryCursorArgs,
  tertiaryPage,
} from './tertiary-attendance-decisions.helper';
import type { RuleActor } from './tertiary-rule-authority.helper';
import { RULE_VIEW_SELECT, ruleView } from './tertiary-rule-view.helper';

/** The drafts and published versions of the acting school, newest first. */
export async function listRules(
  prisma: PrismaService,
  actor: RuleActor,
  query: TertiaryRuleListQueryDto,
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
    kind: query.kind,
  };
  const limit = query.limit ?? 25;
  const rows = await prisma.tertiary_attendance_policy_rules.findMany({
    where: {
      ...scope,
      ...(query.programme_id ? { scope_ref: query.programme_id } : {}),
    },
    select: RULE_VIEW_SELECT,
    ...tertiaryCursorArgs(limit, query.cursor),
    take: limit + 1,
  });
  const page = tertiaryPage(rows, limit);
  const drafted = [
    ...new Set(
      page.data.filter((r) => r.status === 'DRAFT').map((r) => r.scope_ref),
    ),
  ];
  const heads = drafted.length
    ? await prisma.tertiary_attendance_policy_rules.groupBy({
        by: ['scope_ref'],
        where: { ...scope, OR: drafted.map((scope_ref) => ({ scope_ref })) },
        _max: { version_no: true },
      })
    : [];
  const newest = new Map(heads.map((h) => [h.scope_ref, h._max.version_no]));
  return {
    pagination: 'LIVE_KEYSET' as const,
    data: page.data.map((row) =>
      ruleView(
        row,
        row.status === 'DRAFT' &&
          row.drafted_by !== actor.userId &&
          newest.get(row.scope_ref) === row.version_no,
      ),
    ),
    meta: page.meta,
  };
}

/** The acting school's programmes, for the rule form's picker. */
export async function listRuleProgrammes(
  prisma: PrismaService,
  actor: RuleActor,
  query: TertiarySchoolPageQueryDto,
) {
  const limit = query.limit ?? 25;
  const rows = await prisma.academic_programs.findMany({
    where: {
      tenant_id: actor.tenantId,
      academic_departments: departmentInSchool({
        tenantId: actor.tenantId,
        organizationId: actor.organizationId,
      }),
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    select: { id: true, name: true, code: true },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = tertiaryPage(rows, limit);
  return {
    pagination: 'LIVE_KEYSET' as const,
    data: page.data.map(({ id, name, code }) => ({ id, name, code })),
    meta: page.meta,
  };
}
