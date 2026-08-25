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
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CreateApiKeyDto, ListApiKeysDto } from './dto/security-onprem.dto';
import {
  ApiKeyPageResponseDto,
  ApiKeyUnavailableResponseDto,
} from './dto/security-api-key-response.dto';
import { SecurityApiKeysService } from './security-apikeys.service';
import { assertTenantWideSecurityAuthority } from './security-tenantwide-authority.helper';

const subject = (request: Request) =>
  (request.user as { sub?: string })?.sub ?? '';

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security/api-keys')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
export class SecurityApiKeysController {
  constructor(private readonly apiKeys: SecurityApiKeysService) {}

  @Get()
  @ApiOperation({ summary: 'List tenant API keys' })
  @ApiOkResponse({ type: ApiKeyPageResponseDto })
  list(@Req() request: Request, @Query() query: ListApiKeysDto) {
    assertTenantWideSecurityAuthority(request);
    return this.apiKeys.listKeys(
      subject(request),
      query.cursor,
      query.limit ?? 50,
    );
  }

  @Post()
  @HttpCode(HttpStatus.SERVICE_UNAVAILABLE)
  @ApiOperation({
    summary:
      'API-key issuance (unavailable until request authentication exists)',
  })
  @ApiServiceUnavailableResponse({ type: ApiKeyUnavailableResponseDto })
  create(@Req() request: Request, @Body() dto: CreateApiKeyDto) {
    assertTenantWideSecurityAuthority(request);
    return this.apiKeys.createKey(subject(request), {
      name: dto.name,
      permissions: dto.permissions,
      rate_limit: dto.rate_limit,
      expires_at: dto.expires_at,
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Revoke a tenant API key' })
  revoke(@Req() request: Request, @Param('id', ParseUUIDPipe) id: string) {
    assertTenantWideSecurityAuthority(request);
    return this.apiKeys.revokeKey(subject(request), id);
  }
}
