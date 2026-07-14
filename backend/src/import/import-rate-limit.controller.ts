import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ImportRateLimitService } from './import-rate-limit.service';
import { RateLimitCheckDto } from './dto/import-rate-limit.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const IMPORT_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

/** Plan-based invite/import throttling for the bulk-import flow. */
@ApiTags('Imports')
@ApiBearerAuth('supabase-jwt')
@Controller('import')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...IMPORT_ROLES)
export class ImportRateLimitController {
  constructor(private readonly service: ImportRateLimitService) {}

  @Get('rate-limit/config/:tenantId')
  @ApiOperation({ summary: 'Plan-based invite limits for the caller tenant' })
  @ApiParam({
    name: 'tenantId',
    format: 'uuid',
    description: 'Ignored — tenant resolved from JWT',
  })
  getConfig(@Req() req: AuthenticatedRequest) {
    return this.service.getConfig(req.user.sub);
  }

  @Post('rate-limit/check')
  @ApiOperation({ summary: 'Check a bulk invite against hourly/daily limits' })
  check(@Body() dto: RateLimitCheckDto, @Req() req: AuthenticatedRequest) {
    return this.service.check(req.user.sub, dto);
  }
}
