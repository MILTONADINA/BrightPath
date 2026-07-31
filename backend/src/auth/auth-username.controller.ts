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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { Public } from './public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { ValidateUsernameDto, LookupEmailByUsernameDto } from './dto/auth.dto';
import { resolveUniqueUserEmail } from './username-resolution.helper';
import { AuthenticatedRequest } from './authenticated-request.interface';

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
  async checkUsernameExists(
    @Query() data: ValidateUsernameDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req?.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant context required');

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
  async validateUsername(
    @Body() data: ValidateUsernameDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req?.user?.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant context required');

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
  async lookupEmailByUsername(@Body() data: LookupEmailByUsernameDto) {
    // Username login REQUIRES resolving the email client-side (client-side
    // Supabase auth). Return it when found; abuse is bounded by the 3/min
    // throttle above. Return email:null (not an error) when not found so the
    // response shape is uniform.
    return {
      email: await resolveUniqueUserEmail(
        this.prisma,
        this.logger,
        data.username,
        'lookupEmail',
      ),
    };
  }

  @Public()
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @Get('resolve-username/:username')
  @ApiOperation({ summary: 'Resolve a username to its email (public)' })
  async resolveUsername(@Param('username') username: string) {
    // GET alias the portal's username-login flow calls; same tenant-safe
    // resolution as POST username/lookup-email (see resolveUniqueUserEmail).
    return {
      email: await resolveUniqueUserEmail(
        this.prisma,
        this.logger,
        username,
        'resolveUsername',
      ),
    };
  }
}
