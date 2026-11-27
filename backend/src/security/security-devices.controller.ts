import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  HttpCode,
  UseGuards,
  ParseUUIDPipe,
  Optional,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { SecurityDevicesService } from './security-devices.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { assertMfaSelfOrAdmin } from './security-mfa-self-scope';
import {
  SecurityKeysTrustedDeviceCheckDto,
  SecurityKeysTrustedDeviceCheckResultDto,
  SecurityKeysTrustedDeviceDto,
  SecurityKeysTrustedDeviceRegisterDto,
} from './security-devices-claims.helper';

/** Tenant from the verified JWT (SupabaseGuard); never from the body. */
const jwtTenantOf = (req: Request): string | null =>
  (req.user as { tenant_id?: string } | undefined)?.tenant_id ?? null;

// Trusted-device reads + registration/lookup — extracted from
// SecurityMfaController (Q-10 god-file limit). Devices are a distinct concern
// from MFA enrollment/verification.
const SELF_OR_ADMIN = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.TEACHER,
  UserRole.PARENT,
  UserRole.STUDENT,
];

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard, SameTenantUserGuard)
export class SecurityDevicesController {
  constructor(
    private readonly securityService: SecurityService,
    private readonly devices: SecurityDevicesService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  @Get('devices/:userId/trusted')
  @ApiOperation({ summary: 'Get trusted devices for a user' })
  @ApiParam({ name: 'userId', format: 'uuid' })
  @ApiOkResponse({ type: [SecurityKeysTrustedDeviceDto] })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getTrustedDevices(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.securityService.fetchTrustedDevices(userId);
  }

  @Post('devices/:userId/trusted')
  @HttpCode(201)
  @ApiOperation({
    summary: 'Register a trusted device for a user',
    description:
      'Device-integrity, root/jailbreak, presence, distribution and signature claims are telemetry only (FR-019).',
  })
  @ApiParam({ name: 'userId', format: 'uuid' })
  @ApiCreatedResponse({ type: SecurityKeysTrustedDeviceDto })
  @Roles(...SELF_OR_ADMIN)
  async addTrustedDevice(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: SecurityKeysTrustedDeviceRegisterDto,
    @Req() req: Request,
  ) {
    await assertMfaSelfOrAdmin(this.prisma, req, userId);
    return this.devices.register(userId, dto, jwtTenantOf(req));
  }

  @Post('devices/:userId/check')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Check whether a device fingerprint is trusted',
    description:
      'Decided from trusted_devices only; any client claim is telemetry and never trust (FR-019).',
  })
  @ApiParam({ name: 'userId', format: 'uuid' })
  @ApiOkResponse({ type: SecurityKeysTrustedDeviceCheckResultDto })
  @Roles(...SELF_OR_ADMIN)
  async checkTrustedDevice(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: SecurityKeysTrustedDeviceCheckDto,
    @Req() req: Request,
  ) {
    await assertMfaSelfOrAdmin(this.prisma, req, userId);
    return this.devices.check(userId, dto.fingerprint, jwtTenantOf(req), dto);
  }
}
