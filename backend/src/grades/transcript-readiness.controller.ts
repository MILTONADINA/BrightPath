import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import {
  TranscriptReadinessParamsDto,
  TranscriptReadinessQueryDto,
} from './dto/transcript-readiness.dto';
import { TranscriptReadinessService } from './transcript-readiness.service';
import { TranscriptReadinessResponseDto } from './dto/transcript-record-response.dto';

/**
 * FR-001 / US-90.1: answers whether a transcript operation has every authority it
 * needs configured. A missing authority is named; nothing is inferred.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-readiness')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptReadinessController {
  constructor(private readonly readiness: TranscriptReadinessService) {}

  @Get(':operation')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Whether a transcript operation is configured; answers not_configured and names each missing authority',
  })
  @ApiOkResponse({ type: TranscriptReadinessResponseDto })
  check(
    @Param() params: TranscriptReadinessParamsDto,
    @Query() query: TranscriptReadinessQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptReadinessResponseDto> {
    return this.readiness.readiness(
      requireTenantId(req.user.tenant_id),
      params.operation,
      query.issuer_id,
    );
  }
}
