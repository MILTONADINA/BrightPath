import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { MaintenanceCompletionCorrectionDto } from './dto/maintenance-completion-correction.dto';
import { MaintenanceCompletionCorrectionService } from './maintenance-completion-correction.service';
import { MaintenanceCompletionRowDto } from './dto/maintenance-completion-response.dto';

/**
 * FR-006 / US-59.3: append-only completion corrections. The shared global
 * IdempotencyInterceptor binds the Idempotency-Key header; the body intent_id
 * binds the stored row (409 on reuse with a different body).
 */
@ApiTags('Maintenance')
@ApiBearerAuth('supabase-jwt')
@Controller('maintenance')
@UseGuards(SupabaseGuard, RolesGuard)
export class MaintenanceCompletionCorrectionController {
  constructor(
    private readonly service: MaintenanceCompletionCorrectionService,
  ) {}

  @Post('work-orders/:id/completion-corrections')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.MAINTENANCE_OFFICER,
  )
  @ApiOperation({
    summary:
      'Append a correction that supersedes a completion; the original is never changed (FR-006)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiResponse({
    status: 201,
    type: MaintenanceCompletionRowDto,
    description: 'Correction recorded (or the same intent replayed)',
  })
  @ApiResponse({
    status: 403,
    description:
      'AUTH.ROLE.INSUFFICIENT (no grant source yet), ASSET.SCOPE.LEAF_GRANT_REQUIRED or MAINTENANCE.ACCEPTANCE.SEPARATION_OF_DUTIES',
  })
  @ApiResponse({
    status: 404,
    description: 'RESOURCE.NOT_FOUND or MAINTENANCE.COMPLETION.NOT_FOUND',
  })
  @ApiResponse({
    status: 409,
    description:
      'MAINTENANCE.COMPLETION.SUPERSEDED, MAINTENANCE.WORK_ORDER.STALE or intent reuse',
  })
  @ApiResponse({ status: 422, description: 'MAINTENANCE.ACCEPTANCE.MISSING' })
  correct(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MaintenanceCompletionCorrectionDto,
  ) {
    return this.service.correct(req.user.sub, id, dto);
  }
}
