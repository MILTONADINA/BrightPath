import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from './supabase.guard';
import {
  RequiresSecurityKeysCapability,
  SecurityKeysCapabilityGuard,
} from './security-keys-capability.guard';
import type { AuthenticatedRequest } from './authenticated-request.interface';
import { SecurityKeyVersionsService } from './security-key-versions.service';
import { SecurityKeyRotationService } from './security-key-rotation.service';
import { SecurityReleaseEvidenceService } from './security-release-evidence.service';
import { requireIdempotencyKey } from './security-keys-supply-chain.helper';
import {
  SecurityKeysApproveDto,
  SecurityKeysKeyVersionPageDto,
  SecurityKeysListQueryDto,
  SecurityKeysReleaseEvidenceDto,
  SecurityKeysReleaseEvidenceQueryDto,
  SecurityKeysRotateDto,
  SecurityKeysRotationDto,
} from './dto/security-keys-supply-chain.dto';

/** Operator key endpoints: 5 per 60 s per operator (API Requirements). */
const OPERATOR_KEY_THROTTLE = { long: { limit: 5, ttl: 60_000 } };

/**
 * Feature 80 operator routes (relative to /api/v1). Platform scope only:
 * deny-by-default catalogue capability (OWNER-GRANT-001), never a role label.
 * No route accepts or returns key material or a secret value.
 */
@ApiTags('Security Keys and Supply Chain')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({
  description: 'SECURITY.CAPABILITY.DENIED or SECURITY.STEP_UP.REQUIRED',
})
@Controller('security')
@UseGuards(SupabaseGuard)
export class SecurityKeysSupplyChainController {
  constructor(
    private readonly versions: SecurityKeyVersionsService,
    private readonly rotations: SecurityKeyRotationService,
    private readonly evidence: SecurityReleaseEvidenceService,
  ) {}

  @Get('keys')
  @Throttle(OPERATOR_KEY_THROTTLE)
  @ApiOperation({
    summary: 'Key versions by purpose with state and fingerprint prefix',
  })
  @ApiOkResponse({ type: SecurityKeysKeyVersionPageDto })
  listKeys(
    @Request() req: AuthenticatedRequest,
    @Query() query: SecurityKeysListQueryDto,
  ): Promise<SecurityKeysKeyVersionPageDto> {
    return this.versions.list(req, query);
  }

  @Post('keys/rotate')
  @UseGuards(SecurityKeysCapabilityGuard)
  @RequiresSecurityKeysCapability('security.keys.rotate.request')
  @HttpCode(201)
  @Throttle(OPERATOR_KEY_THROTTLE)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Request a key rotation (PENDING_APPROVAL; two-person)',
  })
  @ApiOkResponse({ type: SecurityKeysRotationDto })
  @ApiConflictResponse({ description: 'SECURITY.KEY_VERSION.UNAVAILABLE' })
  requestRotation(
    @Request() req: AuthenticatedRequest,
    @Body() dto: SecurityKeysRotateDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<SecurityKeysRotationDto> {
    requireIdempotencyKey(key);
    return this.rotations.request(req, dto);
  }

  @Post('keys/rotations/:id/approve')
  @UseGuards(SecurityKeysCapabilityGuard)
  @RequiresSecurityKeysCapability('security.keys.rotate.approve')
  @HttpCode(200)
  @Throttle(OPERATOR_KEY_THROTTLE)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary: 'Second-person approval that applies a pending rotation',
  })
  @ApiOkResponse({ type: SecurityKeysRotationDto })
  @ApiConflictResponse({
    description:
      'SECURITY.ROTATION.EXPIRED or SECURITY.KEY_VERSION.UNAVAILABLE',
  })
  approveRotation(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SecurityKeysApproveDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<SecurityKeysRotationDto> {
    requireIdempotencyKey(key);
    return this.rotations.approve(req, id, dto);
  }

  @Get('release-evidence')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Latest scanner, provenance, SBOM and deployment evidence',
  })
  @ApiOkResponse({ type: SecurityKeysReleaseEvidenceDto })
  @ApiServiceUnavailableResponse({ description: 'SECURITY.EVIDENCE.MISSING' })
  releaseEvidence(
    @Request() req: AuthenticatedRequest,
    @Query() query: SecurityKeysReleaseEvidenceQueryDto,
  ): Promise<SecurityKeysReleaseEvidenceDto> {
    return this.evidence.latest(req, query);
  }
}
