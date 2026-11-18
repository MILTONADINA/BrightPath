import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AssetAcquisitionService } from './asset-acquisition.service';
import { ApiModelReadOk } from './asset-stock-model-docs.helper';
import {
  AssetEvidenceAcquisitionPageDto,
  AssetEvidenceConditionEventDto,
  AssetEvidenceConditionHistoryDto,
  AssetEvidenceConditionRecordDto,
  AssetEvidencePageQueryDto,
} from './dto/asset-evidence.dto';

type Req = { user: { sub: string } };
const UUID = new ParseUUIDPipe();

/**
 * Feature 59 FR-004/FR-005 (BP-BLUEPRINT-0751-001): acquisition records
 * (evidence by private file id only) and versioned condition/location. @Roles
 * is a coarse pre-filter only; the authority is the named capability resolved
 * per school leaf in the service, deny-by-default (OWNER-GRANT-001). Registered
 * before AssetsController so these /assets/:id/* routes are matched here. The
 * global ReleaseAdmissionGuard and IdempotencyInterceptor apply to every route.
 */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
export class AssetEvidenceController {
  constructor(private readonly service: AssetAcquisitionService) {}

  @Get(':id/acquisitions')
  @ApiModelReadOk(
    'Append-only acquisition records (page <= 100): exact purchase money with its currency, warranty, evidence as a private file id',
    AssetEvidenceAcquisitionPageDto,
    'ASSET.REGISTER.NOT_FOUND',
  )
  acquisitions(
    @Request() req: Req,
    @Param('id', UUID) id: string,
    @Query() q: AssetEvidencePageQueryDto,
  ): Promise<AssetEvidenceAcquisitionPageDto> {
    return this.service.acquisitions(req.user.sub, id, q);
  }

  @Get(':id/condition-history')
  @ApiModelReadOk(
    'Versioned condition and location (newest first, page <= 100) with the current version',
    AssetEvidenceConditionHistoryDto,
    'ASSET.REGISTER.NOT_FOUND',
  )
  conditionHistory(
    @Request() req: Req,
    @Param('id', UUID) id: string,
    @Query() q: AssetEvidencePageQueryDto,
  ): Promise<AssetEvidenceConditionHistoryDto> {
    return this.service.conditionHistory(req.user.sub, id, q);
  }

  @Post(':id/condition-events')
  @ApiOperation({
    summary:
      'Append a condition/location version on the observed baseVersion; never overwrites history',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Same value as body intent_id',
  })
  @ApiCreatedResponse({
    type: AssetEvidenceConditionRecordDto,
    description: 'Version appended or replayed',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'ASSET.REGISTER.NOT_FOUND' })
  @ApiResponse({
    status: 409,
    description:
      'ASSET.CONDITION.STALE or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiResponse({
    status: 403,
    description:
      'AUTH.ROLE.INSUFFICIENT (no grant source), ASSET.SCOPE.LEAF_GRANT_REQUIRED or ASSET.CLASS.NOT_ENABLED',
  })
  @ApiResponse({
    status: 503,
    description: 'RELEASE_AUTHORITY_UNAVAILABLE (operation not admitted)',
  })
  appendCondition(
    @Request() req: Req,
    @Param('id', UUID) id: string,
    @Body() dto: AssetEvidenceConditionEventDto,
  ) {
    return this.service.appendCondition(req.user.sub, id, dto);
  }
}
