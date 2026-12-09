import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { ResultMappingDto } from './dto/result-mapping.dto';
import { ResultMappingService } from './result-mapping.service';
import { ResultMappingRowResponseDto } from './dto/result-mapping-response.dto';

/**
 * FR-005 / FR-006: maps a verified result to a label and exact points under the scale
 * in force; corrections append a superseding version and keep the history.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/result-mappings')
@UseGuards(SupabaseGuard, RolesGuard)
export class ResultMappingController {
  constructor(private readonly mappings: ResultMappingService) {}

  @Post(':gradeId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Map a verified result under the scale in force; appends a superseding version when the result or scale changed',
  })
  @ApiCreatedResponse({ type: ResultMappingRowResponseDto })
  mapResult(
    @Param('gradeId', ParseUUIDPipe) gradeId: string,
    @Body() dto: ResultMappingDto,
    @Req() req: RoleScopedRequest,
  ): Promise<ResultMappingRowResponseDto> {
    return this.mappings.mapResult(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      gradeId,
      dto,
    );
  }

  @Get(':gradeId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary: 'Mapping history for one result, newest first (at most 100)',
  })
  @ApiOkResponse({ type: [ResultMappingRowResponseDto] })
  listMappings(
    @Param('gradeId', ParseUUIDPipe) gradeId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<ResultMappingRowResponseDto[]> {
    return this.mappings.listMappings(
      requireTenantId(req.user.tenant_id),
      gradeId,
    );
  }
}
