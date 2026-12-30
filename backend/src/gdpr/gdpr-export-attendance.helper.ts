// BP-ATTENDANCE-CORRECT-001 (feature 31, rule 11): the learner's export gives
// each mark's effective value and, for a corrected mark, the stored original and
// every version of it.
import {
  effectiveEntry,
  REGISTER_CORRECTIONS,
} from '../attendance/attendance-effective-mark.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  readCompleteGdprRows,
  type GdprMaterializationBudget,
} from './gdpr-complete-read.helper';

export async function readExportableAttendance(
  prisma: PrismaService,
  tenantId: string,
  studentIds: string[],
  budget: GdprMaterializationBudget,
) {
  const rows = await readCompleteGdprRows(
    (page) =>
      requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
        prisma.attendance_entries.findMany({
          // prisma-scan-allow-unbounded: INV-TRUTH-004 helper supplies take + id cursor.
          where: { student_id: { in: studentIds }, tenant_id: tenantId },
          include: {
            attendance_entry_corrections: {
              where: { tenant_id: tenantId },
              orderBy: { version_no: 'desc' },
              select: {
                version_no: true,
                status: true,
                previous_status: true,
                reason: true,
                corrected_at: true,
                organization_id: true,
              },
            },
          },
          ...page,
        }),
      ),
    budget,
  );
  return rows.map((row) => {
    const { attendance_entry_corrections: recorded = [], ...stored } = row;
    const { status, original_status } = effectiveEntry(
      { status: stored.status, attendance_entry_corrections: recorded },
      stored.organization_id,
    );
    if (original_status === undefined) return stored;
    const versions = recorded
      .filter((v) => v.organization_id === stored.organization_id)
      .map(({ organization_id: _school, ...version }) => version)
      .reverse();
    return { ...stored, status, original_status, versions };
  });
}
