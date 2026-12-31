import { refuseDerivedClassChange } from './class-derived.guard';
import {
  JoinableDbClient,
  withJoinedTransaction,
} from '../common/joined-transaction.helper';

/**
 * Soft-delete a class (is_active=false) AND cascade to its class_sections in one
 * transaction. Section reads filter class_sections.is_active, so without the
 * cascade an orphaned live section keeps the "deleted" class fully live in
 * dropdowns / timetable-init / attendance / enrollment. Tenant-scoped.
 */
export async function softDeleteClassCascade(
  prisma: JoinableDbClient,
  id: string,
  tenantId: string,
) {
  return withJoinedTransaction(prisma, async (tx) => {
    // FR-005.b: a derived class is deleted by no route, online or offline.
    const target = await tx.classes.findFirst({
      where: { id, tenant_id: tenantId },
      select: { source_cohort_key: true },
    });
    if (target?.source_cohort_key) refuseDerivedClassChange();
    await tx.class_sections.updateMany({
      where: { class_id: id, tenant_id: tenantId, is_active: true },
      data: { is_active: false },
    });
    return tx.classes.update({ where: { id }, data: { is_active: false } });
  });
}
