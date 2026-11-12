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
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { RecordTranscriptLabelDto } from './dto/transcript-label.dto';
import { TranscriptLabelService } from './transcript-label.service';

/**
 * FR-014 / US-90.8: records the independent scope and authenticity labels of a
 * transcript request. The route accepts no issuance reference (FR-015 not built).
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-requests')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptLabelController {
  constructor(private readonly labels: TranscriptLabelService) {}

  @Post(':id/labels')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Record transcript scope (interim/final) and authenticity (official/unofficial) labels with pending, appealed and omitted results',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  recordLabels(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordTranscriptLabelDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.labels.recordLabels(id, tenantId, req.user.sub, dto);
  }
}
