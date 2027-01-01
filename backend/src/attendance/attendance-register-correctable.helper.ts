import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { DAY_MS, correctionWindowDays } from './attendance-correction.helper';
import { currentRegisterMark } from './attendance-register-correction-write.helper';
import {
  CORRECTABLE_REGISTER_STATUSES,
  registerNotCorrectable,
  type RegisterScope,
} from './attendance-register-correction.helper';

/**
 * What must hold before a correction of one mark is written or asked for: the
 * register's state, the published window, and that the mark is still the one the
 * caller saw (an in-place edit changes the mark and leaves version_no).
 */
export async function correctableMark(
  prisma: PrismaService,
  scope: RegisterScope,
  dto: { student_id: string; base_version_no: number; base_status: string },
) {
  const { tenantId, organizationId, recordId } = scope;
  const register = await prisma.attendance_records.findFirst({
    where: {
      id: recordId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { status: true, marked_at: true, updated_at: true },
  });
  if (!register || !CORRECTABLE_REGISTER_STATUSES.includes(register.status)) {
    throw registerNotCorrectable(register?.status ?? 'unknown');
  }
  const days = await correctionWindowDays(prisma, tenantId, organizationId);
  if (Date.now() > register.marked_at.getTime() + days * DAY_MS) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_CORRECTION_WINDOW_CLOSED,
      'The correction window for this register has closed',
    );
  }
  const mark = await currentRegisterMark(prisma, scope, dto.student_id);
  if (
    dto.base_version_no !== mark.versionNo ||
    dto.base_status !== mark.status
  ) {
    throw new DomainException(
      ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
      'This mark changed since you reviewed it; reload and review',
      { current_version_no: mark.versionNo, current_status: mark.status },
    );
  }
  return { register, mark };
}
