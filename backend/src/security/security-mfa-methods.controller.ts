import {
  Controller,
  Post,
  Delete,
  Param,
  Req,
  HttpCode,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { SecurityMfaMethodsService } from './security-mfa-methods.service';
import { LegacyCredentialWriteGuard } from '../auth-ceremonies/legacy-credential-write.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { requireActorId } from '../common/require-actor-id';

const sub = (req: Request) =>
  requireActorId((req.user as { sub?: string })?.sub);
const ADMINS = [UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER];

/**
 * SecurityMfaMethodsController — operates on individual MFA method rows by their
 * own id (as opposed to SecurityMfaController, which works per-user). The portal
 * lists a user's methods and then verifies/removes a specific one by row id.
 * Isolation is enforced in the service: the method's owning user must live in
 * the caller's tenant. Split out of security-mfa.controller.ts to keep that
 * controller under the 150-line limit.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security')
// FR-012 / PREFLIGHT G3.2: verifying or removing a legacy BrightPath factor row
// writes quarantined user_mfa material; denied like the sibling controllers.
@UseGuards(LegacyCredentialWriteGuard, SupabaseGuard, RolesGuard)
export class SecurityMfaMethodsController {
  constructor(
    private readonly security: SecurityService,
    private readonly methods: SecurityMfaMethodsService,
  ) {}

  @Post('mfa/methods/:mfaId/verify')
  @HttpCode(200)
  @Roles(...ADMINS)
  @ApiOperation({ summary: 'Mark a specific MFA method (by id) as verified' })
  verifyMethod(
    @Req() req: Request,
    @Param('mfaId', ParseUUIDPipe) mfaId: string,
  ) {
    return this.security.verifyMfaMethodById(sub(req), mfaId);
  }

  @RequireMfaProof()
  @Delete('mfa/methods/:mfaId')
  @Roles(...ADMINS)
  @ApiOperation({ summary: 'Remove a specific MFA method (by id)' })
  removeMethod(
    @Req() req: Request,
    @Param('mfaId', ParseUUIDPipe) mfaId: string,
  ) {
    return this.methods.removeById(sub(req), mfaId);
  }
}
