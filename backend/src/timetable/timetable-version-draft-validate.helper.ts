import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  runTimetableValidation,
  toDraftView,
  type TimetableDraftRow,
} from './timetable-version-draft.helper';

/**
 * Validate a draft and store the report. Only a deliberate validation of a draft with
 * no errors makes it `validated`. The write is a compare-and-set on `revision`, so a
 * concurrent edit is a version conflict, never a silent overwrite; it can only address
 * draft or validated rows, never a published one.
 */
export async function validateDraftVersion(
  prisma: PrismaService,
  input: {
    actorId: string;
    tenantId: string;
    org: string;
    draft: TimetableDraftRow;
    deliberate: boolean;
  },
) {
  const { actorId, tenantId, org, draft } = input;
  const report = await runTimetableValidation(
    prisma,
    tenantId,
    org,
    draft.id,
    await resolveTenantTimezone(prisma, tenantId),
  );
  const clean = input.deliberate && report.length === 0;
  const moved = await prisma.timetable_versions.updateMany({
    where: {
      id: draft.id,
      tenant_id: tenantId,
      organization_id: org,
      revision: draft.revision,
      state: { in: ['draft', 'validated'] },
    },
    data: {
      state: clean ? 'validated' : 'draft',
      validation_report: report as Prisma.InputJsonValue,
      validated_at: clean ? new Date() : null,
      validated_by: clean ? actorId : null,
    },
  });
  if (moved.count !== 1) {
    throw new DomainException(
      ErrorCode.TIMETABLE_VERSION_CONFLICT,
      'The draft changed while it was being validated; validate again',
    );
  }
  return toDraftView(
    { ...draft, state: clean ? 'validated' : 'draft' },
    report,
  );
}
