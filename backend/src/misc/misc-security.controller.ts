import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { MiscErrorLogsService } from './misc-error-logs.service';
import { MiscIpWhitelistService } from './misc-ip-whitelist.service';
import {
  CheckIpWhitelistDto,
  CreateErrorLogDto,
  CreateIpWhitelistDto,
  ErrorLogsQueryDto,
} from './dto/misc-security.dto';

const SEC_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.PLATFORM_ADMIN,
] as const;

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscSecurityController {
  constructor(
    private readonly errorLogs: MiscErrorLogsService,
    private readonly ipWhitelist: MiscIpWhitelistService,
  ) {}

  // ============ ERROR LOGS ============

  @Get('error-logs')
  @Roles(...SEC_ROLES)
  @ApiOperation({ summary: 'List captured security error logs' })
  listErrorLogs(
    @Query() query: ErrorLogsQueryDto,
    @CurrentUser() user: { sub: string },
  ) {
    const limit = query.limit ? parseInt(query.limit, 10) : 100;
    return this.errorLogs.list(user.sub, Number.isNaN(limit) ? 100 : limit);
  }

  @Post('error-logs')
  @Roles(...SEC_ROLES)
  @ApiOperation({ summary: 'Create a security error log entry' })
  createErrorLog(
    @Body() dto: CreateErrorLogDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.errorLogs.create(user.sub, dto);
  }

  @Post('error-logs/:errorId/resolve')
  @HttpCode(HttpStatus.OK)
  @Roles(...SEC_ROLES)
  @ApiOperation({ summary: 'Mark a security error log as resolved' })
  @ApiParam({ name: 'errorId', format: 'uuid' })
  resolveErrorLog(
    @Param('errorId', ParseUUIDPipe) errorId: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.errorLogs.resolve(user.sub, errorId);
  }

  // ============ IP WHITELIST ============

  @Get('ip-whitelist')
  @Roles(...SEC_ROLES)
  @ApiOperation({ summary: 'List allowlisted IPs for the tenant' })
  listIps(@CurrentUser() user: { sub: string }) {
    return this.ipWhitelist.list(user.sub);
  }

  @Post('ip-whitelist')
  @Roles(...SEC_ROLES)
  @ApiOperation({ summary: 'Add an IP to the tenant allowlist' })
  createIp(
    @Body() dto: CreateIpWhitelistDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.ipWhitelist.create(user.sub, dto);
  }

  @Post('ip-whitelist/check')
  @HttpCode(HttpStatus.OK)
  @Roles(...SEC_ROLES)
  @ApiOperation({ summary: 'Check whether an IP is allowlisted' })
  checkIp(
    @Body() dto: CheckIpWhitelistDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.ipWhitelist.check(user.sub, dto.ip);
  }

  @Delete('ip-whitelist/:id')
  @Roles(...SEC_ROLES)
  @ApiOperation({ summary: 'Remove an IP from the tenant allowlist' })
  @ApiParam({ name: 'id', format: 'uuid' })
  removeIp(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.ipWhitelist.remove(user.sub, id);
  }
}
