import {
  Controller,
  Get,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

// Trusted-device reads — extracted from SecurityMfaController (Q-10 god-file
// limit) so the MFA controller has room for the self-service enable change.
// Devices are a distinct concern from MFA enrollment/verification.
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard, SameTenantUserGuard)
export class SecurityDevicesController {
  constructor(private readonly securityService: SecurityService) {}

  @Get('devices/:userId/trusted')
  @ApiOperation({ summary: 'Get trusted devices for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getTrustedDevices(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.securityService.fetchTrustedDevices(userId);
  }
}
