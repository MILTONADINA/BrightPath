import { applyDecorators, UseFilters } from '@nestjs/common';
import type { CounselingCapabilityId } from '../common/capabilities/counseling.capabilities';
import { RequiresCounselingCapability } from './counseling-capability.guard';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import { CounselingOperation } from './counseling-profile.guard';

/**
 * FR-007 / FR-009: the metadata a counseling handler OUTSIDE this module needs
 * so that it authorizes exactly as this module's own routes do. It declares the
 * closed-catalogue operation id that CounselingProfileGuard admits or refuses,
 * the one capability CounselingCapabilityGuard requires, and the denial-audit
 * filter. The guards themselves stay an explicit
 * `@UseGuards(CounselingProfileGuard, CounselingCapabilityGuard)` on each
 * handler so the operation catalogue (which reads `@UseGuards` statically)
 * records them; the case-assignment or purpose predicate is applied by
 * CounselingLegacyAccessService in the handler's service.
 */
export const CounselingLegacyRoute = (
  operationId: string,
  capability: CounselingCapabilityId,
) =>
  applyDecorators(
    CounselingOperation(operationId),
    RequiresCounselingCapability(capability),
    UseFilters(CounselingDenialAuditFilter),
  );
