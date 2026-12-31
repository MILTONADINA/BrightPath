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
  const transport = Prisma.sql`tenant_id=${p.tenant}::uuid AND student_id=${p.learner}::uuid
    AND revoked_at IS NULL AND (valid_to IS NULL OR valid_to > now())
    AND (recipient_ref !~* ${UUID} OR lower(recipient_ref) IN (
      SELECT x.id::text FROM (${records}) x(id)
      UNION SELECT y.id::text FROM (${accounts}) y(id)))`;
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id)
    SELECT ${key},'handover',id FROM public.transport_handover_authorities WHERE ${transport}`);
  await tx.$executeRaw(Prisma.sql`
    UPDATE public.transport_handover_authorities SET revoked_at=now() WHERE ${transport}`);
  const boarding = Prisma.sql`tenant_id=${p.tenant}::uuid AND student_id=${p.learner}::uuid
    AND status='active' AND (recipient_user_id IS NULL OR recipient_user_id IN (${accounts}))`;
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id)
    SELECT ${key},'boarding',id FROM public.boarding_recipient_authorizations WHERE ${boarding}`);
  await tx.$executeRaw(Prisma.sql`
    UPDATE public.boarding_recipient_authorizations SET status='held' WHERE ${boarding}`);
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
        AND o.case_id<>h.case_id AND c.state IN ('held','ended'))`;
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.transport_handover_authorities
      (tenant_id,organization_id,student_id,recipient_ref,valid_from,valid_to,created_by)
    SELECT a.tenant_id,a.organization_id,a.student_id,a.recipient_ref,
      greatest(a.valid_from,now()),a.valid_to,${p.actor}::uuid
    FROM public.guardian_link_held_rows h
    JOIN public.transport_handover_authorities a ON a.tenant_id=h.tenant_id AND a.id=h.row_id
    WHERE ${mine} AND h.source='handover' AND (a.valid_to IS NULL OR a.valid_to > now())`);
  await tx.$executeRaw(Prisma.sql`
    UPDATE public.boarding_recipient_authorizations b SET status='active'
    WHERE b.tenant_id=${p.tenant}::uuid AND b.status='held' AND EXISTS (
      SELECT 1 FROM public.guardian_link_held_rows h
      WHERE ${mine} AND h.source='boarding' AND h.row_id=b.id)`);
}
