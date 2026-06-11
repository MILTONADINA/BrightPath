import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { RiskAlertsService } from './risk-alerts.service';

class ResolveAlertDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resolution?: string;
}

class DismissAlertDto {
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
  acknowledge(
    @Param('alertId', ParseUUIDPipe) alertId: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.acknowledge(user.sub, alertId);
  }

  @Post(':alertId/resolve')
  @HttpCode(HttpStatus.OK)
  @Roles(...RISK_ROLES)
  @ApiOperation({ summary: 'Resolve a student risk alert' })
  @ApiParam({ name: 'alertId', format: 'uuid' })
  resolve(
    @Param('alertId', ParseUUIDPipe) alertId: string,
    @Body() _dto: ResolveAlertDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.resolve(user.sub, alertId);
  }

  @Post(':alertId/dismiss')
  @HttpCode(HttpStatus.OK)
  @Roles(...RISK_ROLES)
  @ApiOperation({ summary: 'Dismiss a student risk alert' })
  @ApiParam({ name: 'alertId', format: 'uuid' })
  dismiss(
    @Param('alertId', ParseUUIDPipe) alertId: string,
    @Body() _dto: DismissAlertDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.dismiss(user.sub, alertId);
  }
}
