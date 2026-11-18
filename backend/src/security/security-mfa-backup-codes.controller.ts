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
} from '@nestjs/swagger';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LegacyCredentialWriteGuard } from '../auth-ceremonies/legacy-credential-write.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { assertMfaSelfOrAdmin } from './security-mfa-self-scope';
import { ValidateBackupCodeDto } from './dto/security-extras.dto';

/**
 * MFA backup-code status + validation. Both routes are keyed by :userId;
 * SameTenantUserGuard proves tenant-mateship and assertMfaSelfOrAdmin pins a
 * low-tier caller to their OWN account (an admin may act for a tenant-mate).
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
// FR-012: legacy backup-code verifier writes are denied (quarantined material).
@UseGuards(
  LegacyCredentialWriteGuard,
  SupabaseGuard,
  RolesGuard,
  SameTenantUserGuard,
)
export class SecurityMfaBackupCodesController {
  constructor(
    private readonly backupCodes: SecurityMfaBackupCodesService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  @Get('mfa/:userId/backup-codes/status')
  @ApiOperation({ summary: 'Total vs. used MFA backup codes for a user' })
  @ApiParam({ name: 'userId', format: 'uuid' })
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  async status(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: Request,
  ) {
    await assertMfaSelfOrAdmin(this.prisma, req, userId);
    return this.backupCodes.status(userId);
  }

  @Post('mfa/:userId/backup-codes/validate')
  @HttpCode(200)
  @ApiOperation({ summary: 'Validate (and consume) an MFA backup code' })
  @ApiParam({ name: 'userId', format: 'uuid' })
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  async validate(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: ValidateBackupCodeDto,
    @Req() req: Request,
  ): Promise<{ valid: boolean }> {
    await assertMfaSelfOrAdmin(this.prisma, req, userId);
    const valid = await this.backupCodes.consume(userId, dto.code);
    return { valid };
  }
}
