import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { ImpersonationService } from './impersonation.service';
import { ImpersonationAuditService } from './impersonation-audit.service';
import {
  StartImpersonationDto,
  LogImpersonationActionDto,
  ImpersonationLogsQueryDto,
  ImpersonationStatsQueryDto,
} from './dto/auth.dto';

class EndImpersonationDto {
  @IsOptional() @IsString() notes?: string;
}

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@SkipSubscription()
@UseGuards(SupabaseGuard)
export class AuthImpersonationController {
  constructor(
    private readonly impersonation: ImpersonationService,
    private readonly impersonationAudit: ImpersonationAuditService,
  ) {}

  @Get('impersonation/logs')
  @ApiOperation({ summary: 'List impersonation audit logs for the tenant' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async getImpersonationLogs(
    @Request() req: AuthenticatedRequest,
    @Query() query: ImpersonationLogsQueryDto,
  ) {
    return this.impersonationAudit.fetchLogs(req.user.tenant_id || '', query);
  }

  @Get('impersonation/stats')
  @ApiOperation({ summary: 'Aggregate impersonation stats for the tenant' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async getImpersonationStats(
    @Request() req: AuthenticatedRequest,
    @Query() query: ImpersonationStatsQueryDto,
  ) {
    return this.impersonationAudit.fetchStats(
      req.user.tenant_id || '',
      query.periodDays,
    );
  }

  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @Post('impersonation/start')
  @ApiOperation({ summary: 'Start impersonation session' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async startImpersonation(
    @Request() req: AuthenticatedRequest,
    @Body() data: StartImpersonationDto,
  ) {
    return this.impersonation.startImpersonation(
      req.user.sub,
      req.user.tenant_id || '',
      data,
    );
  }

  @Post('impersonation/:sessionId/end')
  @ApiOperation({ summary: 'End impersonation session' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async endImpersonation(
    @Request() req: AuthenticatedRequest,
    @Param('sessionId') sessionId: string,
    @Body() _data: EndImpersonationDto,
  ) {
    return this.impersonation.endImpersonation(
      sessionId,
      req.user.sub,
      req.user.tenant_id || '',
    );
  }

  @Post('impersonation/:sessionId/log-action')
  @ApiOperation({ summary: 'Log an action during impersonation' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async logImpersonationAction(
    @Request() req: AuthenticatedRequest,
    @Param('sessionId') sessionId: string,
    @Body() data: LogImpersonationActionDto,
  ) {
    return this.impersonation.logImpersonationAction(
      sessionId,
      req.user.sub,
      req.user.tenant_id || '',
      data,
    );
  }
}
