import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import {
  RegisterIssuerKeyDto,
  RevokeIssuerKeyDto,
} from './dto/transcript-issuer-key.dto';
import { TranscriptIssuerKeyService } from './transcript-issuer-key.service';
import {
  TranscriptIssuerKeyEventResponseDto,
  TranscriptIssuerKeyRowResponseDto,
  TranscriptIssuerKeyVersionResponseDto,
} from './dto/transcript-issuer-response.dto';

/**
 * FR-013 (BP-BLUEPRINT-0585-001): issuer key registration (rotation), revocation and the
 * key state in force. Responses carry public key material and state only.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-issuer-keys')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptIssuerKeyController {
  constructor(private readonly keys: TranscriptIssuerKeyService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Register the next issuer key version (public key and custody reference only); a prior active version is superseded in the same transaction',
  })
  @ApiCreatedResponse({ type: TranscriptIssuerKeyRowResponseDto })
  register(
    @Body() dto: RegisterIssuerKeyDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptIssuerKeyRowResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.keys.register(tenantId, req.user.sub, dto);
  }

  @Post(':issuerId/versions/:keyVersion/revoke')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Revoke one issuer key version (append-only event); a revoked latest version stops issuance',
  })
  @ApiCreatedResponse({ type: TranscriptIssuerKeyEventResponseDto })
  revoke(
    @Param('issuerId', ParseUUIDPipe) issuerId: string,
    @Param('keyVersion', ParseIntPipe) keyVersion: number,
    @Body() dto: RevokeIssuerKeyDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptIssuerKeyEventResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.keys.revoke(tenantId, req.user.sub, issuerId, keyVersion, dto);
  }

  @Get(':issuerId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'List the issuer key versions with the state in force (active, superseded, revoked); at most 100',
  })
  @ApiOkResponse({ type: [TranscriptIssuerKeyVersionResponseDto] })
  list(
    @Param('issuerId', ParseUUIDPipe) issuerId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptIssuerKeyVersionResponseDto[]> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.keys.listKeys(tenantId, issuerId);
  }
}
