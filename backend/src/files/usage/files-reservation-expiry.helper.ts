import { PrismaService } from '../../prisma/prisma.service';
import { ABANDONED_RESERVATION_GRACE_SECONDS } from '../lifecycle/file-lifecycle-policy';

/** Bound on abandoned reservations retired per cleanup run. */
export const ABANDONED_RESERVATION_EXPIRY_LIMIT = 100;

/**
 * INV-STORAGE-010 orphan sweep. A provider upload capability outlives its
 * reservation, so bytes can land at a RESERVED object's path after the
 * reservation closed and never reach confirm. Once EVERY reservation of the
 * object expired longer ago than the provider lifetime (no capability can
 * still write), the object moves RESERVED -> EXPIRED, which the existing
 * claim-CAS cleanup then purges from the quarantine bucket.
 *
 * Control-plane (system reconciler) write: the reservation correlation is
 * predicated on the object's own tenant_id and organization_id, the update
 * re-checks RESERVED (a concurrent confirm wins), and each run is bounded.
 */
export async function expireAbandonedReservations(
  prisma: PrismaService,
): Promise<number> {
  return prisma.$executeRaw`
    UPDATE public.file_objects o
       SET state = 'EXPIRED', updated_at = now()
     WHERE o.state = 'RESERVED'
       AND o.id IN (
         SELECT c.id FROM public.file_objects c
          WHERE c.state = 'RESERVED'
            AND NOT EXISTS (
              SELECT 1 FROM public.file_reservations r
               WHERE r.object_id = c.id
                 AND r.tenant_id = c.tenant_id
                 AND r.organization_id = c.organization_id
                 AND r.expires_at > now() - make_interval(secs => ${ABANDONED_RESERVATION_GRACE_SECONDS}))
          ORDER BY c.updated_at ASC, c.id ASC
          LIMIT ${ABANDONED_RESERVATION_EXPIRY_LIMIT}
       )`;
}
