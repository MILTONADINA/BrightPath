import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  Logger,
  ForbiddenException,
  ServiceUnavailableException,
  GoneException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { Public } from './public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { ValidateUsernameDto, LookupEmailByUsernameDto } from './dto/auth.dto';
import { AuthenticatedRequest } from './authenticated-request.interface';
import { ProjectedResponse } from '../common/validation/response-projection';
import * as R from './dto/auth-identity-response.dto';
import { assertDeclaredTenantMatchesPrincipal } from './auth-username-scope.helper';

@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@SkipSubscription()
@UseGuards(SupabaseGuard)
export class AuthUsernameController {
  private readonly logger = new Logger(AuthUsernameController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get('username/exists')
  @ApiOperation({ summary: 'Check if a username exists' })
  @ProjectedResponse(R.ApiDtoErrorsUsernameExistsResponseDto)
  async checkUsernameExists(
    @Query() data: ValidateUsernameDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req?.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    assertDeclaredTenantMatchesPrincipal(data.tenantId, tenantId);

    try {
      // R78: match canonical_username (the column the UNIQUE index and the
      // setUsername write path both use), not the raw case-sensitive column —
      // otherwise a case variant reads as free and then 23505s on save.
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM user_identity
        WHERE tenant_id = ${tenantId}::uuid
          AND canonical_username = ${data.username.toLowerCase()}
        LIMIT 1
      `;
      return { exists: (result?.length || 0) > 0 };
    } catch (error) {
      this.logger.error(
        'checkUsernameExists failed',
        (error as Error)?.message || error,
      );
      throw new ServiceUnavailableException(
        'Username availability could not be checked',
      );
    }
  }

  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @Post('username/validate')
  @ApiOperation({ summary: 'Validate a username format and availability' })
  @ProjectedResponse(R.ApiDtoErrorsUsernameValidationResponseDto, {
    created: true,
  })
  async validateUsername(
    @Body() data: ValidateUsernameDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req?.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    assertDeclaredTenantMatchesPrincipal(data.tenantId, tenantId);

    const username = data.username;
    const isValidFormat = /^[a-zA-Z0-9_]{3,20}$/.test(username);
    if (!isValidFormat) {
      return {
        valid: false,
        available: false,
        error: 'Username must be 3-20 characters, alphanumeric or underscore',
      };
    }
    try {
      // R78: canonical_username — see checkUsernameExists.
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM user_identity
        WHERE tenant_id = ${tenantId}::uuid
          AND canonical_username = ${username.toLowerCase()}
        LIMIT 1
      `;
      return {
        valid: true,
        available: (result?.length || 0) === 0,
        error: (result?.length || 0) > 0 ? 'Username already taken' : null,
      };
    } catch (error) {
      this.logger.error(
        'validateUsername failed',
        (error as Error)?.message || error,
      );
      throw new ServiceUnavailableException(
        'Username availability could not be checked',
      );
    }
  }

  @Public()
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @Post('username/lookup-email')
  @ApiOperation({ summary: 'Look up email by username (public)' })
  @ApiResponse({ status: 410, description: 'Disabled; sign in with email' })
  lookupEmailByUsername(@Body() data: LookupEmailByUsernameDto) {
    void data;
    return Promise.reject(
      new GoneException(
        'Public username-to-email resolution is disabled; sign in with email',
      ),
    );
  }

  @Public()
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @Get('resolve-username/:username')
  @ApiOperation({ summary: 'Resolve a username to its email (public)' })
  @ApiResponse({ status: 410, description: 'Disabled; sign in with email' })
  resolveUsername(@Param('username') username: string) {
    void username;
    return Promise.reject(
      new GoneException(
        'Public username-to-email resolution is disabled; sign in with email',
      ),
    );
  }
}
