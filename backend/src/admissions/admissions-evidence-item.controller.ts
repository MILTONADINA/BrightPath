import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { mutationIdentity } from '../enrollments/enrollment-mutation-identity';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsEvidenceItemService } from './admissions-evidence-item.service';
import {
  AdmissionsEvidenceItemOperationTag,
  AdmissionsEvidenceItemReleaseGuard,
  EvidenceItemRouteDocs,
} from './admissions-evidence-item-helper';
import {
  AdmissionsConfirmEvidenceReceiptDto,
  AdmissionsEvidenceItemViewDto,
  AdmissionsEvidenceReservationViewDto,
  AdmissionsEvidenceVerificationViewDto,
  AdmissionsReserveEvidenceItemDto,
  AdmissionsVerifyEvidenceItemDto,
} from './dto/evidence-item.dto';

const REUSED = 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';

/**
 * FR-002 evidence-response routes (BP-APPLICATION-EVIDENCE-REQUEST-AC-001).
 * Both release guards run first and answer RELEASE.OPERATION.DISABLED: the
 * active profile admits neither the row nor any file-custody operation
 * (OWNER-FILE-001). The role label only narrows who reaches the service; the
 * service still requires the exact capability (deny-by-default).
 */
@ApiTags('Admissions')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(
  AdmissionsReleaseGuard,
  AdmissionsEvidenceItemReleaseGuard,
  SupabaseGuard,
  RolesGuard,
  AdmissionsIdempotencyKeyGuard,
)
export class AdmissionsEvidenceItemController {
  constructor(private readonly items: AdmissionsEvidenceItemService) {}

  @Post('admissions/applications/:id/evidence-requests/:requestId/items')
  @HttpCode(201)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-APPLICATION-EVIDENCE-REQUEST-001')
  @AdmissionsEvidenceItemOperationTag('EVIDENCE-ITEM-RESERVE')
  @ApiOperation({
    summary: 'Reserve one private-custody upload for an open evidence request',
  })
  @ApiParam({ name: 'requestId', format: 'uuid' })
  @EvidenceItemRouteDocs(
    `ADMISSIONS.POLICY.NOT_CONFIGURED, ADMISSIONS.APPLICATION.STATE_CONFLICT, ADMISSIONS.EVIDENCE_ITEM.STATE_CONFLICT or ${REUSED}`,
    'ADMISSIONS.EVIDENCE.OUTSIDE_APPROVED_CRITERIA',
  )
  @ApiCreatedResponse({
    description: 'The RESERVED item and its one-purpose upload capability',
    type: AdmissionsEvidenceReservationViewDto,
  })
  reserve(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() dto: AdmissionsReserveEvidenceItemDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.items.reserve(tenant_id, id, requestId, dto, actorId);
  }

  @Post('admissions/applications/:id/evidence-items/:itemId/receipt')
  @HttpCode(200)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-APPLICATION-EVIDENCE-REQUEST-001')
  @AdmissionsEvidenceItemOperationTag('EVIDENCE-ITEM-CONFIRM-RECEIPT')
  @ApiOperation({
    summary: 'Confirm receipt of a reserved evidence item (never verification)',
  })
  @ApiParam({ name: 'itemId', format: 'uuid' })
  @EvidenceItemRouteDocs(
    `ADMISSIONS.APPLICATION.STATE_CONFLICT, ADMISSIONS.EVIDENCE_ITEM.STATE_CONFLICT, ADMISSIONS.EVIDENCE_ITEM.RESERVATION_EXPIRED or ${REUSED}`,
    'ADMISSIONS.EVIDENCE_ITEM.NOT_RECEIVABLE',
  )
  @ApiOkResponse({
    description: 'The RECEIVED item; it carries no verification fact',
    type: AdmissionsEvidenceItemViewDto,
  })
  confirmReceipt(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: AdmissionsConfirmEvidenceReceiptDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.items.confirmReceipt(tenant_id, id, itemId, dto, actorId);
  }

  @Post('admissions/applications/:id/evidence-items/:itemId/verifications')
  @HttpCode(201)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-APPLICATION-EVIDENCE-REQUEST-001')
  @AdmissionsEvidenceItemOperationTag('EVIDENCE-ITEM-VERIFY')
  @ApiOperation({ summary: 'Record a separate staff verification fact' })
  @ApiParam({ name: 'itemId', format: 'uuid' })
  @EvidenceItemRouteDocs(
    `ADMISSIONS.EVIDENCE_ITEM.STATE_CONFLICT (not RECEIVED) or ${REUSED}`,
  )
  @ApiCreatedResponse({
    description: 'The appended verification fact',
    type: AdmissionsEvidenceVerificationViewDto,
  })
  verify(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Body() dto: AdmissionsVerifyEvidenceItemDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.items.verify(tenant_id, id, itemId, dto, actorId);
  }
}
