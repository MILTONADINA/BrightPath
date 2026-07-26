import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** Extract the target status from a Prisma status update input (string or {set}). */
function targetStatusOf(
  raw: Prisma.disciplinary_sanctionsUncheckedUpdateInput['status'],
): string | undefined {
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object' && 'set' in raw) {
    return (raw as { set?: string }).set;
  }
  return undefined;
}

/**
 * Terminal state-machine guard for the generic sanction PATCH. `completed` is a
 * terminal status owned by completeSanction()'s CAS. UpdateSanctionDto exposes a
 * free `status`, so a generic update({ status: 'active' }) would REOPEN a
 * completed sanction — resurrecting it into the active dashboards and sidestepping
 * the completeSanction() compare-and-set. Refuse any status change that moves a
 * completed sanction off `completed`; benign non-status edits stay allowed.
 */
export function assertSanctionNotReopened(
  currentStatus: string | null | undefined,
  data: Prisma.disciplinary_sanctionsUncheckedUpdateInput,
): void {
  const target = targetStatusOf(data.status);
  if (currentStatus === 'completed' && target && target !== 'completed') {
    throw new BadRequestException(
      'Sanction is completed and cannot be reopened',
    );
  }
}
