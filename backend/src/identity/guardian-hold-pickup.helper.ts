import { Prisma } from '@prisma/client';

/**
 * Feature 21 P3-34: who may collect the learner. A transport authority can only
 * be revoked, so a lift issues it again; a boarding authorisation reads `held`.
 * A reference that names no account is suspended too, whoever it belongs to.
 */
export interface PickupScope {
  tenant: string;
  school: string;
  actor: string;
  caseId: string;
  learner: string;
}

const UUID = '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

export async function suspendPickups(
  tx: Prisma.TransactionClient,
  p: PickupScope,
  accounts: Prisma.Sql,
  records: Prisma.Sql,
) {
  const key = Prisma.sql`${p.tenant}::uuid,${p.school}::uuid,${p.caseId}::uuid`;
  // What another hold already suspended without an account is recorded here
  // too, so that it returns only when the last of those holds is lifted.
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id)
    SELECT DISTINCT ${key},h.source,h.row_id FROM public.guardian_link_held_rows h
    JOIN public.guardian_link_cases c ON c.tenant_id=h.tenant_id AND c.id=h.case_id
    LEFT JOIN public.transport_handover_authorities a
      ON h.source='handover' AND a.tenant_id=h.tenant_id AND a.id=h.row_id
    LEFT JOIN public.boarding_recipient_authorizations b
      ON h.source='boarding' AND b.tenant_id=h.tenant_id AND b.id=h.row_id
    WHERE h.tenant_id=${p.tenant}::uuid AND c.learner_id=${p.learner}::uuid
      AND c.id<>${p.caseId}::uuid AND c.state IN ('held','ended')
      AND (a.recipient_ref !~* ${UUID}
        OR (h.source='boarding' AND b.recipient_user_id IS NULL))
    ON CONFLICT DO NOTHING`);
  const transport = Prisma.sql`tenant_id=${p.tenant}::uuid AND organization_id=${p.school}::uuid AND student_id=${p.learner}::uuid
    AND revoked_at IS NULL AND (valid_to IS NULL OR valid_to > now())
    AND (recipient_ref !~* ${UUID} OR lower(recipient_ref) IN (
      SELECT x.id::text FROM (${records}) x(id)
      UNION SELECT y.id::text FROM (${accounts}) y(id)))`;
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id)
    SELECT ${key},'handover',id FROM public.transport_handover_authorities WHERE ${transport}`);
  await tx.$executeRaw(Prisma.sql`
    UPDATE public.transport_handover_authorities SET revoked_at=now() WHERE ${transport}`);
  const boarding = Prisma.sql`tenant_id=${p.tenant}::uuid AND organization_id=${p.school}::uuid AND student_id=${p.learner}::uuid
    AND status='active' AND (recipient_user_id IS NULL OR recipient_user_id IN (${accounts}))`;
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id)
    SELECT ${key},'boarding',id FROM public.boarding_recipient_authorizations WHERE ${boarding}`);
  await tx.$executeRaw(Prisma.sql`
    UPDATE public.boarding_recipient_authorizations SET status='held' WHERE ${boarding}`);
}

/** The database suspends a nameless pickup unless the act is a release. */
const releasing = (tx: Prisma.TransactionClient, on: 'on' | 'off') =>
  tx.$executeRaw(
    Prisma.sql`SELECT set_config('bp.guardian_pickup_release', ${on}, true)`,
  );

/** A marker row on every record of a suspended pickup; history is append-only. */
function markReleased(
  tx: Prisma.TransactionClient,
  tenant: string,
  source: 'handover' | 'boarding',
  rowId: string,
) {
  return tx.$executeRaw(Prisma.sql`
    INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id)
    SELECT tenant_id,organization_id,case_id,${`${source}_released`},row_id
    FROM public.guardian_link_held_rows
    WHERE tenant_id=${tenant}::uuid AND source=${source} AND row_id=${rowId}::uuid
    ON CONFLICT DO NOTHING`);
}

/** A revocation or dispute during a hold: the lift must not give this back. */
export async function keepSuspended(
  tx: Prisma.TransactionClient,
  tenant: string,
  source: 'handover' | 'boarding',
  rowId: string,
): Promise<boolean> {
  const rows = await tx.$queryRaw<{ kept?: boolean }[]>(Prisma.sql`
    INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id)
    SELECT tenant_id,organization_id,case_id,${`${source}_withdrawn`},row_id
    FROM public.guardian_link_held_rows
    WHERE tenant_id=${tenant}::uuid AND source=${source} AND row_id=${rowId}::uuid
    ON CONFLICT DO NOTHING RETURNING true AS kept`);
  return rows.some((row) => row.kept === true);
}

/** A reviewer gives back one suspended pickup that names no account. */
export async function releasePickup(
  tx: Prisma.TransactionClient,
  p: PickupScope,
  id: string,
): Promise<boolean> {
  const rows = await tx.$queryRaw<{ source: string }[]>(Prisma.sql`
    SELECT h.source FROM public.guardian_link_held_rows h
    JOIN public.guardian_link_cases mine ON mine.tenant_id=h.tenant_id AND mine.id=h.case_id
    WHERE h.tenant_id=${p.tenant}::uuid AND h.case_id=${p.caseId}::uuid
      AND h.row_id=${id}::uuid AND h.source IN ('boarding','handover')
      AND mine.learner_id=${p.learner}::uuid
      AND (mine.state='held' OR (mine.state='ended' AND h.source='boarding' AND EXISTS (
        SELECT 1 FROM public.boarding_recipient_authorizations b
        JOIN public.guardian_link_case_events e ON e.tenant_id=b.tenant_id AND e.case_id=mine.id
        WHERE b.tenant_id=h.tenant_id AND b.id=h.row_id AND b.student_id=mine.learner_id
          AND b.organization_id=${p.school}::uuid AND e.action='confirm_end' AND b.authorized_at>e.recorded_at)))
      AND NOT EXISTS (SELECT 1 FROM public.guardian_link_held_rows shared
        JOIN public.guardian_link_case_events e ON e.tenant_id=shared.tenant_id AND e.case_id=shared.case_id
        WHERE shared.tenant_id=h.tenant_id AND shared.row_id=h.row_id AND shared.source=h.source
          AND e.action IN ('hold','propose_end') AND e.actor_id=${p.actor}::uuid)
      AND NOT EXISTS (SELECT 1 FROM public.guardian_link_cases c
        WHERE c.tenant_id=h.tenant_id AND c.learner_id=${p.learner}::uuid
          AND c.id<>h.case_id AND c.state IN ('held','ended'))
      AND NOT EXISTS (SELECT 1 FROM public.guardian_link_held_rows w
        WHERE w.tenant_id=h.tenant_id AND w.row_id=h.row_id
          AND w.source IN (h.source || '_withdrawn','handover_released'))`);
  const source = rows[0]?.source === 'boarding' ? 'boarding' : 'handover';
  if (!rows.length) return false;
  await releasing(tx, 'on');
  const done =
    source === 'boarding'
      ? await tx.$executeRaw(Prisma.sql`
          UPDATE public.boarding_recipient_authorizations SET status='active'
          WHERE tenant_id=${p.tenant}::uuid AND id=${id}::uuid AND status='held'
            AND organization_id=${p.school}::uuid AND student_id=${p.learner}::uuid
            AND recipient_user_id IS NULL`)
      : await tx.$executeRaw(Prisma.sql`
          INSERT INTO public.transport_handover_authorities
            (tenant_id,organization_id,student_id,recipient_ref,valid_from,valid_to,created_by)
          SELECT tenant_id,organization_id,student_id,recipient_ref,
            greatest(valid_from + interval '1 microsecond',now()),valid_to,${p.actor}::uuid
          FROM public.transport_handover_authorities
          WHERE tenant_id=${p.tenant}::uuid AND id=${id}::uuid AND recipient_ref !~* ${UUID}
            AND organization_id=${p.school}::uuid AND student_id=${p.learner}::uuid
            AND (valid_to IS NULL OR valid_to > now())`);
  await releasing(tx, 'off');
  if (done !== 1) return false;
  await markReleased(tx, p.tenant, source, id);
  await tx.audit_logs.create({
    data: {
      tenant_id: p.tenant,
      user_id: p.actor,
      action: 'guardian.review.release_pickup',
      resource_type: `${source}_pickup`,
      resource_id: id,
      changes: { case_id: p.caseId },
      status: 'success',
    },
  });
  return true;
}

/** Is a name-only boarding authorisation waiting for a reviewer? */
export async function pickupWaiting(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  tenant: string,
  learner: string,
  authorisation: string,
): Promise<boolean> {
  const rows = await tx.$queryRaw<{ pickup_waiting?: boolean }[]>(Prisma.sql`
    SELECT true AS pickup_waiting FROM public.guardian_link_cases c
    WHERE c.tenant_id=${tenant}::uuid AND c.learner_id=${learner}::uuid
      AND c.state IN ('held','ended')
      AND NOT EXISTS (SELECT 1 FROM public.guardian_link_held_rows r
        WHERE r.tenant_id=c.tenant_id AND r.case_id=c.id
          AND r.source='boarding_released' AND r.row_id=${authorisation}::uuid)
    LIMIT 1`);
  return rows.some((row) => row.pickup_waiting === true);
}

/** Give back what this case suspended and no other hold in force records. */
export async function restorePickups(
  tx: Prisma.TransactionClient,
  p: PickupScope,
) {
  const mine = Prisma.sql`h.tenant_id=${p.tenant}::uuid AND h.case_id=${p.caseId}::uuid
    AND NOT EXISTS (SELECT 1 FROM public.guardian_link_held_rows o
      JOIN public.guardian_link_cases c ON c.tenant_id=o.tenant_id AND c.id=o.case_id
      WHERE o.tenant_id=h.tenant_id AND o.source=h.source AND o.row_id=h.row_id
        AND o.case_id<>h.case_id AND c.state IN ('held','ended'))
    AND NOT EXISTS (SELECT 1 FROM public.guardian_link_held_rows w
      WHERE w.tenant_id=h.tenant_id AND w.row_id=h.row_id
        AND w.source IN (h.source || '_withdrawn','handover_released'))`;
  await releasing(tx, 'on');
  const originals = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
    WITH originals AS (
      SELECT a.* FROM public.guardian_link_held_rows h
      JOIN public.transport_handover_authorities a ON a.tenant_id=h.tenant_id AND a.id=h.row_id
      WHERE ${mine} AND h.source='handover' AND (a.valid_to IS NULL OR a.valid_to > now())
        AND a.organization_id=${p.school}::uuid AND a.student_id=${p.learner}::uuid
    ), issued AS (INSERT INTO public.transport_handover_authorities
      (tenant_id,organization_id,student_id,recipient_ref,valid_from,valid_to,created_by)
    SELECT
      a.tenant_id,a.organization_id,a.student_id,a.recipient_ref,
      greatest(a.valid_from + interval '1 microsecond',now()),a.valid_to,${p.actor}::uuid
    FROM originals a RETURNING id)
    SELECT id FROM originals`);
  for (const original of originals)
    await markReleased(tx, p.tenant, 'handover', original.id);
  await tx.$executeRaw(Prisma.sql`
    UPDATE public.boarding_recipient_authorizations b SET status='active'
    WHERE b.tenant_id=${p.tenant}::uuid AND b.organization_id=${p.school}::uuid
      AND b.student_id=${p.learner}::uuid AND b.status='held' AND EXISTS (
      SELECT 1 FROM public.guardian_link_held_rows h
      WHERE ${mine} AND h.source='boarding' AND h.row_id=b.id)`);
  await releasing(tx, 'off');
}
