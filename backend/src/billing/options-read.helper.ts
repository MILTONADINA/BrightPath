import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import {
  requestTenantId,
  requestGrantPrincipalId,
} from '../common/request-identity';
import type { OptionsQuery } from './options.dto';
import type { Rules } from './option-rules.helper';
const SIZE = 50;
export type Tx = Prisma.TransactionClient;
export function scope(
  req: SchoolCapabilityRequest,
  school?: string,
  config = false,
  own = false,
) {
  const tenant = requestTenantId(req),
    actor = requestGrantPrincipalId(req);
  const capability: 'BP-ACADEMIC-SUBJECT-001' | 'BP-ENROLMENT-CREATE-001' =
    config ? 'BP-ACADEMIC-SUBJECT-001' : 'BP-ENROLMENT-CREATE-001';
  if (
    !school ||
    (!own &&
      !req.schoolCapabilityGrants?.some(
        (g) => g.organizationId === school && g.capability === capability,
      ))
  )
    throw new ForbiddenException();
  return {
    tenant,
    capability,
    actor,
    school,
    own,
    where: Prisma.sql`tenant_id=${tenant}::uuid and organization_id=${school}::uuid`,
  };
}
export type Scope = ReturnType<typeof scope>;
export const members = Prisma.sql`array(select subject_code from school_option_members m where (m.tenant_id,m.organization_id,m.draft_id)=(d.tenant_id,d.organization_id,d.id) order by subject_code)`;
function pairs(kind: string) {
  return Prisma.sql`coalesce((select json_agg(json_build_object('subject',subject_code,'other',other_code)) from school_option_rules r where (r.tenant_id,r.organization_id,r.draft_id)=(d.tenant_id,d.organization_id,d.id) and kind=${kind}),'[]'::json)`;
}
const fields = Prisma.sql`d.id,d.name,d.minimum,d.maximum,d.base_version+1 as version,${members} subjects,${pairs('exclusion')} exclusions,${pairs('prerequisite')} prerequisites`;
export const published = Prisma.sql`school_option_drafts d join school_option_publications p on (p.tenant_id,p.organization_id,p.draft_id)=(d.tenant_id,d.organization_id,d.id)`;
export const latest = Prisma.sql`not exists(select 1 from school_option_drafts n join school_option_publications v on v.draft_id=n.id and v.organization_id=n.organization_id and v.tenant_id=n.tenant_id where (n.tenant_id,n.organization_id,n.year_id,n.name)=(d.tenant_id,d.organization_id,d.year_id,d.name) and coalesce(n.grade_id,n.program_id)=coalesce(d.grade_id,d.program_id) and (n.grade_id is null)=(d.grade_id is null) and n.base_version>d.base_version)`;
export function catalogue(s: Scope) {
  return Prisma.sql`select v.code,v.name from academic_subject_versions v
    join subjects t on (t.tenant_id,t.source_organization_id,t.source_subject_key,t.code)=
      (v.tenant_id,v.organization_id,v.subject_key,v.code)
    where v.tenant_id=${s.tenant}::uuid and v.organization_id=${s.school}::uuid
      and v.status='active' and v.effective_to is null and t.is_active`;
}
export const newestDraft = Prisma.sql`not exists (
  select 1 from school_option_drafts n where
    (n.tenant_id,n.organization_id,n.year_id,n.name)=(d.tenant_id,d.organization_id,d.year_id,d.name)
    and n.grade_id is not distinct from d.grade_id and n.program_id is not distinct from d.program_id
    and (n.drafted_at,n.id)>(d.drafted_at,d.id))`;
function names(s: Scope, selection = false) {
  const source = selection
    ? Prisma.sql`from school_option_choices m where (m.tenant_id,m.organization_id,m.selection_id)=(a.tenant_id,a.organization_id,a.id)`
    : Prisma.sql`from school_option_members m where (m.tenant_id,m.organization_id,m.draft_id)=(d.tenant_id,d.organization_id,d.id)`;
  return Prisma.sql`array(select coalesce((select name from (${catalogue(s)}) v where v.code=m.subject_code),m.subject_code) ${source} order by m.subject_code) as "subjectNames"`;
}
export async function loadGroup(tx: Tx, s: Scope, id: string, draft = false) {
  const [row] = await tx.$queryRaw<
    (Rules & {
      id: string;
      drafted_by: string;
      year_id: string;
      grade_id: string | null;
      program_id: string | null;
      name: string;
      base_version: number;
    })[]
  >`select ${fields}, d.drafted_by,d.year_id,d.grade_id,d.program_id,d.base_version from ${draft ? Prisma.sql`school_option_drafts d` : published} where d.tenant_id=${s.tenant}::uuid and d.organization_id=${s.school}::uuid and d.id=${id}::uuid and ${draft ? Prisma.sql`true` : latest}`;
  if (!row) throw new NotFoundException('CURRENT_GROUP_REQUIRED');
  return row;
}
export async function browse(
  tx: Tx,
  req: SchoolCapabilityRequest,
  q: OptionsQuery,
  own: boolean,
) {
  const tenant = requestTenantId(req),
    actor = requestGrantPrincipalId(req);
  // LIVE_KEYSET by id: every kind selects an `id`, compared and ordered as text.
  const page = async (inner: Prisma.Sql) => {
    const rows = await tx.$queryRaw<
      { id: string }[]
    >`select * from (${inner}) t where t.id::text > ${q.after ?? ''} order by t.id::text limit ${SIZE + 1}`;
    const data = rows.slice(0, SIZE);
    const hasMore = rows.length > SIZE;
    return {
      data,
      pagination: 'LIVE_KEYSET' as const,
      meta: {
        limit: SIZE,
        hasMore,
        nextCursor: hasMore ? String(data[data.length - 1].id) : null,
      },
    };
  };
  if (own && !['students', 'schools', 'groups', 'selections'].includes(q.kind))
    throw new ForbiddenException();
  if (q.kind === 'schools') {
    const ids = req.schoolCapabilityGrants?.map((g) => g.organizationId) ?? [];
    if (!own && !ids.length) throw new ForbiddenException();
    return page(
      Prisma.sql`select id,name from organizations where tenant_id=${tenant}::uuid and type='school' and is_active and archived_at is null and ${own ? Prisma.sql`id in (select organization_id from students where tenant_id=${tenant}::uuid and profile_id=${actor}::uuid and deleted_at is null and current_status='active')` : Prisma.sql`id in (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})`}`,
    );
  }
  const s = scope(
    req,
    q.organizationId,
    !['students', 'groups', 'selections'].includes(q.kind),
    own,
  );
  const linked = own ? Prisma.sql`and profile_id=${actor}::uuid` : Prisma.empty;
  const learners = Prisma.sql`from students where ${s.where} and deleted_at is null and current_status='active' ${linked}`;
  if (
    own &&
    !(await tx.$queryRaw<object[]>`select id ${learners} limit 1`).length
  )
    throw new ForbiddenException();
  switch (q.kind) {
    case 'students':
      return page(
        Prisma.sql`select id, concat(first_name,' ',last_name,' · ',admission_number) name ${learners}`,
      );
    case 'years':
      return page(
        Prisma.sql`select id,name from academic_years where tenant_id=${tenant}::uuid`,
      );
    case 'grades':
      return page(
        Prisma.sql`select id,name from grade_levels where ${s.where} and is_active`,
      );
    case 'programs':
      return page(
        Prisma.sql`select id,program_name name from programs where ${s.where} and is_active`,
      );
    case 'subjects':
      return page(Prisma.sql`select code id,name from (${catalogue(s)}) c`);
    case 'selections':
      return page(
        Prisma.sql`select a.id,d.name,d.base_version+1 as version,a.confirmed_at is not null as confirmed,${names(s, true)},array(select subject_code from school_option_choices c where (c.tenant_id,c.organization_id,c.selection_id)=(a.tenant_id,a.organization_id,a.id) order by subject_code) subjects from school_option_selections a join school_option_drafts d on (d.tenant_id,d.organization_id,d.id)=(a.tenant_id,a.organization_id,a.draft_id) where a.tenant_id=${tenant}::uuid and a.organization_id=${s.school}::uuid and a.student_id=${q.studentId ?? null}::uuid and a.student_id in (select id ${learners}) and a.withdrawn_at is null`,
      );
    default:
      return page(
        Prisma.sql`select ${fields},${names(s)},y.name as year,coalesce(g.name,b.program_name) as cohort from school_option_drafts d join academic_years y on y.id=d.year_id and y.tenant_id=d.tenant_id left join grade_levels g on (g.id,g.organization_id,g.tenant_id)=(d.grade_id,d.organization_id,d.tenant_id) left join programs b on (b.id,b.organization_id,b.tenant_id)=(d.program_id,d.organization_id,d.tenant_id) left join school_option_publications p on (p.tenant_id,p.organization_id,p.draft_id)=(d.tenant_id,d.organization_id,d.id) where d.tenant_id=${tenant}::uuid and d.organization_id=${s.school}::uuid and ${q.kind === 'drafts' ? Prisma.sql`p.draft_id is null and ${newestDraft} and ${latest}` : Prisma.sql`p.draft_id is not null and ${latest}`}`,
      );
  }
}
