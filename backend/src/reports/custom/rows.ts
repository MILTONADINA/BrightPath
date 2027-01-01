/** The fixed joins and filters of each dataset; the keys select columns here. */
import type { Prisma } from '@prisma/client';
import type { QueueActor } from '../../grades/request-queue/actor';

type Row = { id: string; values: Map<string, string> };
const day = (value: Date | null | undefined) =>
  value ? value.toISOString().slice(0, 10) : '';

export async function datasetRows(
  tx: Prisma.TransactionClient,
  actor: QueueActor,
  definition: { dataset: string; status_filter: string | null },
  take: number,
  cursor?: string,
): Promise<Row[]> {
  const school = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
    ...(cursor ? { id: { gt: cursor } } : {}),
  };
  if (definition.dataset === 'departments') {
    const departments = await tx.departments.findMany({
      where: school,
      select: { id: true, name: true, code: true },
      orderBy: { id: 'asc' },
      take,
    });
    return departments.map((d) => ({
      id: d.id,
      values: new Map([
        ['departments.name', d.name],
        ['departments.code', d.code ?? ''],
      ]),
    }));
  }
  const requests = await tx.transcript_requests.findMany({
    where: {
      ...school,
      ...(definition.status_filter ? { status: definition.status_filter } : {}),
    },
    select: {
      id: true,
      student_id: true,
      request_type: true,
      purpose: true,
      status: true,
      created_at: true,
      processed_at: true,
    },
    orderBy: { id: 'asc' },
    take,
  });
  const students = await tx.students.findMany({
    where: {
      tenant_id: actor.tenantId,
      id: { in: requests.map((r) => r.student_id) },
    },
    select: { id: true, first_name: true, last_name: true },
    take,
  });
  const names = new Map(
    students.map((s) => [s.id, `${s.first_name} ${s.last_name}`]),
  );
  const prefix = 'transcript_requests.';
  return requests.map((r) => ({
    id: r.id,
    values: new Map([
      [`${prefix}learner`, names.get(r.student_id) ?? 'Unknown learner'],
      [`${prefix}type`, r.request_type ?? ''],
      [`${prefix}purpose`, r.purpose ?? ''],
      [`${prefix}status`, r.status ?? ''],
      [`${prefix}requested_on`, day(r.created_at)],
      [`${prefix}processed_on`, day(r.processed_at)],
    ]),
  }));
}
