import { Prisma } from '@prisma/client';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../../common/materialization-limit.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { SmsBroadcastIntent } from './sms-broadcast-intent';
import { dropExplicitSmsOptOuts } from './sms-consent.helper';
import type { DependentDispatchSubject } from '../../privacy-rights/dependent-processing-gate.helper';

export interface SmsRecipient {
  phone: string;
  name?: string;
  /** Feature 83: subject identity for the dependent-processing stop gate. */
  privacy?: DependentDispatchSubject | null;
}

const PAGE = 500;

export async function loadAllParentPhones(
  prisma: PrismaService,
  tenantId: string,
  intent: SmsBroadcastIntent,
): Promise<SmsRecipient[]> {
  const entries: Array<SmsRecipient & { userId: string | null }> = [];
  let scannedGuardians = 0;
  let cursor: string | undefined;
  for (;;) {
    const batch = await prisma.guardians.findMany({
      // Deletion-immune keyset: a vanished cursor row cannot drop the tail.
      where: {
        tenant_id: tenantId,
        sms_opt_in: true,
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: {
        id: true,
        user_id: true,
        phone_primary: true,
        first_name: true,
        last_name: true,
      },
      orderBy: { id: 'asc' },
      take: PAGE,
    });
    // INV-TRUTH-006 / INV-VERIFY-013: cursor pages fixed truncation but left
    // the stitched, billable audience unbounded; charge every source row.
    assertMaterializationWithinLimit(
      scannedGuardians,
      batch.length,
      'all-parent SMS audience',
    );
    scannedGuardians += batch.length;
    for (const guardian of batch) {
      entries.push({
        phone: guardian.phone_primary,
        name: `${guardian.first_name} ${guardian.last_name}`,
        userId: guardian.user_id,
      });
    }
    if (batch.length < PAGE) break;
    cursor = batch[batch.length - 1].id;
  }
  return dropExplicitSmsOptOuts(prisma, tenantId, entries, intent);
}

export async function loadScopedGuardianPhones(
  prisma: PrismaService,
  tenantId: string,
  where: Prisma.student_enrollmentsWhereInput,
  intent: SmsBroadcastIntent,
): Promise<SmsRecipient[]> {
  const studentIds: string[] = [];
  let materializedRows = 0;
  let studentCursor: string | undefined;
  for (;;) {
    const batch = await prisma.student_enrollments.findMany({
      where: studentCursor ? { ...where, id: { gt: studentCursor } } : where,
      select: { id: true, student_id: true },
      orderBy: { id: 'asc' },
      take: PAGE,
    });
    if (!batch.length) break;
    assertMaterializationWithinLimit(
      materializedRows,
      batch.length,
      'class or grade SMS audience',
    );
    materializedRows += batch.length;
    for (const enrollment of batch) studentIds.push(enrollment.student_id);
    if (batch.length < PAGE) break;
    studentCursor = batch[batch.length - 1].id;
  }
  if (!studentIds.length) return [];

  const entries: Array<SmsRecipient & { userId: string | null }> = [];
  let guardianCursor: string | undefined;
  for (;;) {
    const batch = await prisma.student_guardians.findMany({
      where: {
        tenant_id: tenantId,
        student_id: { in: studentIds },
        guardians: { is: { tenant_id: tenantId, sms_opt_in: true } },
        ...(guardianCursor ? { id: { gt: guardianCursor } } : {}),
      },
      select: {
        id: true,
        guardians: {
          select: {
            user_id: true,
            phone_primary: true,
            first_name: true,
            last_name: true,
            sms_opt_in: true,
          },
        },
      },
      orderBy: { id: 'asc' },
      take: PAGE,
    });
    if (!batch.length) break;
    const incomingRows = materializedPageWeight(batch, (row) =>
      Number(Boolean(row.guardians)),
    );
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'class or grade SMS audience',
    );
    materializedRows += incomingRows;
    for (const link of batch) {
      if (link.guardians?.sms_opt_in) {
        entries.push({
          phone: link.guardians.phone_primary,
          name: `${link.guardians.first_name} ${link.guardians.last_name}`,
          userId: link.guardians.user_id,
        });
      }
    }
    if (batch.length < PAGE) break;
    guardianCursor = batch[batch.length - 1].id;
  }
  const filtered = await dropExplicitSmsOptOuts(
    prisma,
    tenantId,
    entries,
    intent,
  );
  return Array.from(new Map(filtered.map((row) => [row.phone, row])).values());
}
