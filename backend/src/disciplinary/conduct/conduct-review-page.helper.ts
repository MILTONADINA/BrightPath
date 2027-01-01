import type { ConductAuthorityTx } from './conduct-authority-ceremony.helper';
import type {
  ConductReviewPageDto,
  ConductReviewRowDto,
  ConductReviewQueryDto,
} from './conduct-review-list.dto';
import type { reviewActor } from './conduct-review-access.helper';
import { schoolMember } from '../../approver-grants/approver-grants-read.helper';
export async function fillReviewPage(
  tx: ConductAuthorityTx,
  query: ConductReviewQueryDto,
  page: ConductReviewPageDto,
  { scope, actor, now }: Awaited<ReturnType<typeof reviewActor>>,
) {
  const { tenantId, principalId: person } = actor;
  const school = scope.organization_id;
  const mine = query.view === 'mine';
  const safety = query.family === 'safety';
  const limit = query.limit ?? 20;
  function slice<T extends { id: string }>(rows: T[]) {
    if (rows.length > limit) page.nextCursor = rows[limit - 1].id;
    return rows.slice(0, limit);
  }
  const after = query.after ? { id: { gt: query.after } } : {};
  const orderBy = { id: 'asc' } as const;
  const learner = async (id: string) => {
    const row = await tx.students.findFirst({
      where: { ...scope, id, deleted_at: null },
      select: { first_name: true, last_name: true },
    });
    return row ? `${row.first_name} ${row.last_name}` : null;
  };
  if (query.view === 'people') {
    const rows = await tx.access_grants.findMany({
      where: {
        ...scope,
        ...after,
        scope_kind: 'SCHOOL',
        status: 'ACTIVE',
        principal_id: { not: person },
      },
      select: { id: true, principal_id: true },
      orderBy,
      take: limit + 1,
    });
    for (const { principal_id: id } of slice(rows)) {
      if (
        page.data.some((item) => item.id === id) ||
        !(await schoolMember(tx, tenantId, school, id))
      )
        continue;
      const user = await tx.public_users.findFirst({
        where: { tenant_id: tenantId, id, status: 'active' },
        select: { first_name: true, last_name: true },
      });
      if (user)
        page.data.push({ id, label: `${user.first_name} ${user.last_name}` });
    }
  } else if (query.view === 'records' && safety) {
    const rows = await tx.conduct_protective_measures.findMany({
      where: { ...scope, ...after, expires_at: { gt: now } },
      select: {
        id: true,
        student_id: true,
        behavior_incident_id: true,
        action: true,
      },
      orderBy,
      take: limit + 1,
    });
    for (const row of slice(rows)) {
      const name = await learner(row.student_id);
      if (name)
        page.data.push({
          id: row.id,
          label: `${name} · ${row.action}`,
          measure_id: row.id,
          behavior_incident_id: row.behavior_incident_id,
        });
    }
  } else if (query.view === 'records') {
    const rows = await tx.behavior_incidents.findMany({
      where: {
        tenant_id: tenantId,
        ...after,
        deleted_at: null,
        students: { ...scope, deleted_at: null },
      },
      select: {
        id: true,
        created_at: true,
        students: { select: { first_name: true, last_name: true } },
      },
      orderBy,
      take: limit + 1,
    });
    page.data = slice(rows).map(({ id, students, created_at }) => ({
      id,
      behavior_incident_id: id,
      label: `${students.first_name} ${students.last_name} · ${created_at?.toISOString()}`,
    }));
  } else {
    const rows = await tx.conduct_record_reviews.findMany({
      where: {
        ...scope,
        ...after,
        family: query.family,
        next: null,
        ...(mine
          ? { principal_id: person, act: 'approve' }
          : { act: { in: ['draft', 'approve'] } }),
      },
      orderBy,
      take: limit + 1,
    });
    for (const row of slice(rows)) {
      const name = row.student_id
        ? await learner(row.student_id)
        : 'School-wide';
      if (!name) continue;
      const measure = row.measure_id
        ? await tx.conduct_protective_measures.findFirst({
            where: {
              ...scope,
              id: row.measure_id,
              student_id: row.student_id ?? '',
              expires_at: { gt: now },
            },
            select: { action: true },
          })
        : null;
      if (safety && !measure) continue;
      const label = `${name} · ${measure?.action ?? row.partition}`;
      if (mine) {
        page.data.push({ id: row.id, label });
        continue;
      }
      const user = await tx.public_users.findFirst({
        where: { tenant_id: tenantId, id: row.principal_id },
        select: { first_name: true, last_name: true },
      });
      const item: ConductReviewRowDto = {
        id: row.id,
        label: `${label} · ${user ? `${user.first_name} ${user.last_name}` : 'Former member'}`,
        act: row.act,
        version: row.version,
        principal_id: row.principal_id,
        can_decide:
          row.principal_id !== person &&
          (row.act === 'draft'
            ? row.author_id !== person
            : [row.actor_id, row.author_id].includes(person)),
        measure_id: row.measure_id,
        behavior_incident_id: row.behavior_incident_id,
        partition: row.partition,
        expires_at: row.expires_at?.toISOString() ?? null,
      };
      page.data.push(item);
    }
  }
  return page;
}
