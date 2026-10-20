import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ListApiKeysDto } from './dto/security-onprem.dto';
import { ApiKeyPageResponseDto } from './dto/security-api-key-response.dto';
import { SecurityApiKeysService } from './security-apikeys.service';
import { assertTenantWideSecurityAuthority } from './security-tenantwide-authority.helper';
import { requireActorId } from '../common/require-actor-id';

const subject = (request: Request) =>
  requireActorId((request.user as { sub?: string })?.sub);

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security/api-keys')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
export class SecurityApiKeysController {
  constructor(private readonly apiKeys: SecurityApiKeysService) {}

  @Get()
  @ApiOperation({ summary: 'List legacy tenant API-key records' })
  @ApiOkResponse({ type: ApiKeyPageResponseDto })
  list(@Req() request: Request, @Query() query: ListApiKeysDto) {
    assertTenantWideSecurityAuthority(request);
    return this.apiKeys.listKeys(
      subject(request),
      query.cursor,
      query.limit ?? 50,
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Revoke a legacy tenant API-key record' })
  revoke(@Req() request: Request, @Param('id', ParseUUIDPipe) id: string) {
    assertTenantWideSecurityAuthority(request);
    return this.apiKeys.revokeKey(subject(request), id);
  }
}
