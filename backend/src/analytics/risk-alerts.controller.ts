import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiPropertyOptional,
  ApiResponse,
} from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RiskAlertItemDto } from './dto/analytics-page-response.dto';
import { RiskAlertsService } from './risk-alerts.service';
import { analyticsAccessContext } from './analytics-access-scope.helper';

class ResolveAlertDto {
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resolution?: string;
}

class DismissAlertDto {
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

const RISK_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.COUNSELOR,
  UserRole.TEACHER,
  UserRole.HOD,
] as const;

@ApiTags('Risk Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/risk/alerts')
@UseGuards(SupabaseGuard, RolesGuard)
export class RiskAlertsController {
  constructor(private readonly service: RiskAlertsService) {}

  @Post(':alertId/acknowledge')
  @HttpCode(HttpStatus.OK)
  @Roles(...RISK_ROLES)
  @ApiOperation({ summary: 'Acknowledge a student risk alert' })
  @ApiParam({ name: 'alertId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'The updated risk alert',
    type: RiskAlertItemDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid alert id or body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Role or school scope not permitted',
  })
  @ApiResponse({ status: 404, description: 'Risk alert not found' })
  acknowledge(
    @Param('alertId', ParseUUIDPipe) alertId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.acknowledge(
      req.user.sub,
      alertId,
      analyticsAccessContext(req),
    );
  }

  @Post(':alertId/resolve')
  @HttpCode(HttpStatus.OK)
  @Roles(...RISK_ROLES)
  @ApiOperation({ summary: 'Resolve a student risk alert' })
  @ApiParam({ name: 'alertId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'The updated risk alert',
    type: RiskAlertItemDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid alert id or body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Role or school scope not permitted',
  })
  @ApiResponse({ status: 404, description: 'Risk alert not found' })
  resolve(
    @Param('alertId', ParseUUIDPipe) alertId: string,
    @Body() _dto: ResolveAlertDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.resolve(
      req.user.sub,
      alertId,
      analyticsAccessContext(req),
    );
  }

  @Post(':alertId/dismiss')
  @HttpCode(HttpStatus.OK)
  @Roles(...RISK_ROLES)
  @ApiOperation({ summary: 'Dismiss a student risk alert' })
  @ApiParam({ name: 'alertId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'The updated risk alert',
    type: RiskAlertItemDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid alert id or body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Role or school scope not permitted',
  })
  @ApiResponse({ status: 404, description: 'Risk alert not found' })
  dismiss(
    @Param('alertId', ParseUUIDPipe) alertId: string,
    @Body() _dto: DismissAlertDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.dismiss(
      req.user.sub,
      alertId,
      analyticsAccessContext(req),
    );
  }
}
