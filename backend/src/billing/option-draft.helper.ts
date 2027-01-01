import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  catalogue,
  published,
  newestDraft,
  type Scope,
  type Tx,
} from './options-read.helper';
import { check, type Rules } from './option-rules.helper';
import type { DraftOption } from './options.dto';
import {
  loadDesignations,
  type LearnerCohort,
} from './subject-designation-read.helper';

export async function validateCatalogue(tx: Tx, s: Scope, d: Rules) {
  check(
    d.maximum >= d.minimum && d.maximum <= d.subjects.length,
    'INVALID_BOUNDS',
  );
  const needed = new Set(d.subjects);
  for (const pair of d.exclusions)
    check(
      needed.has(pair.subject) &&
        needed.has(pair.other) &&
        pair.subject !== pair.other,
      'INVALID_EXCLUSION',
    );
  for (const pair of d.prerequisites)
    check(
      d.subjects.includes(pair.subject) && pair.subject !== pair.other,
      'INVALID_PREREQUISITE',
    );
  for (const pair of d.prerequisites) needed.add(pair.other);
  const rows = await tx.$queryRaw<
    { code: string }[]
  >`select code from (${catalogue(s)}) c where code in (${Prisma.join([...needed])})`;
  check(
    rows.length === needed.size && rows.every((r) => needed.delete(r.code)),
    'SCHOOL_SUBJECT_REQUIRED',
  );
}
export async function base(
  tx: Tx,
  s: Scope,
  name: string,
  year: string,
  grade: string | null,
  program: string | null,
  draft?: string,
) {
  // The first publication has no row to lock. Read the version in a separate
  // statement so READ COMMITTED sees a publisher that finished while waiting.
  const series = JSON.stringify([
    s.tenant,
    s.school,
    year.toLowerCase(),
    grade?.toLowerCase(),
    program?.toLowerCase(),
    name,
  ]);
  await tx.$executeRaw`select pg_advisory_xact_lock(hashtextextended('school-option-series:' || ${series}::text,0))`;
  const current = draft
    ? Prisma.sql`having exists (select 1 from school_option_drafts d where d.id=${draft}::uuid and d.tenant_id=${s.tenant}::uuid and d.organization_id=${s.school}::uuid and ${newestDraft})`
    : Prisma.empty;
  const [row] = await tx.$queryRaw<
    { version: number }[]
  >`select coalesce(max(base_version+1),0) as version from ${published} where d.tenant_id=${s.tenant}::uuid and d.organization_id=${s.school}::uuid and d.name=${name} and d.year_id=${year}::uuid and d.grade_id is not distinct from ${grade}::uuid and d.program_id is not distinct from ${program}::uuid ${current}`;
  if (!row) throw new ConflictException('STALE_DRAFT');
  return row.version;
}
/** STRUCT-SUBJ-009: a core subject is given to the class, never chosen. */
export async function refuseCoreSubjects(
  tx: Tx,
  s: Scope,
  subjects: string[],
  cohort: LearnerCohort,
) {
  const { designations } = await loadDesignations(
    tx,
    s.tenant,
    s.school,
    cohort,
  );
  check(
    !subjects.some((code) => designations.get(code)),
    'CORE_SUBJECT_NOT_OPTIONAL',
  );
}
export async function writeDraft(tx: Tx, s: Scope, d: DraftOption) {
  const { tenant, school, actor } = s;
  check(!!d.gradeId !== !!d.programId, 'ONE_COHORT_REQUIRED');
  const grade = d.gradeId ?? null,
    program = d.programId ?? null;
  const cohort = grade
    ? Prisma.sql`select 1 from grade_levels where ${s.where} and id=${grade}::uuid and is_active`
    : Prisma.sql`select 1 from programs where ${s.where} and id=${program}::uuid and is_active`;
  check(
    (
      await tx.$queryRaw<
        object[]
      >`select id from academic_years where tenant_id=${tenant}::uuid and id=${d.yearId}::uuid and exists(${cohort})`
    ).length,
    'YEAR_OR_COHORT',
  );
  await validateCatalogue(tx, s, d);
  await refuseCoreSubjects(tx, s, d.subjects, {
    gradeLevelId: grade,
    programId: program,
  });
  const version = await base(tx, s, d.name.trim(), d.yearId, grade, program);
  const count =
    await tx.$executeRaw`insert into school_option_drafts(id,tenant_id,organization_id,year_id,grade_id,program_id,name,minimum,maximum,base_version,drafted_by) values (${d.id}::uuid,${tenant}::uuid,${school}::uuid,${d.yearId}::uuid,${grade}::uuid,${program}::uuid,${d.name.trim()},${d.minimum},${d.maximum},${version},${actor}::uuid) on conflict do nothing`;
  if (!count) throw new ConflictException('DRAFT_ALREADY_RECORDED');
  const ref = Prisma.sql`${tenant}::uuid,${school}::uuid,${d.id}::uuid`;
  await tx.$executeRaw`insert into school_option_members(tenant_id,organization_id,draft_id,subject_code) values ${Prisma.join(d.subjects.map((code) => Prisma.sql`(${ref},${code})`))}`;
  const rules = [
    ...d.exclusions.map((r) => ({ ...r, kind: 'exclusion' })),
    ...d.prerequisites.map((r) => ({ ...r, kind: 'prerequisite' })),
  ];
  if (rules.length)
    await tx.$executeRaw`insert into school_option_rules(tenant_id,organization_id,draft_id,subject_code,other_code,kind) values ${Prisma.join(rules.map((r) => Prisma.sql`(${ref},${r.subject},${r.other},${r.kind})`))}`;
  return { id: d.id };
}
