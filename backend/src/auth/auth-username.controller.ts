import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { Public } from './public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { ValidateUsernameDto, LookupEmailByUsernameDto } from './dto/auth.dto';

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
  async checkUsernameExists(@Query('username') username: string) {
    try {
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM user_identity WHERE username = ${username} LIMIT 1
      `;
      return { exists: (result?.length || 0) > 0 };
    } catch (error) {
      this.logger.error(
        'checkUsernameExists failed',
        (error as Error)?.message || error,
      );
      return { exists: false };
    }
  }

  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @Post('username/validate')
  @ApiOperation({ summary: 'Validate a username format and availability' })
  async validateUsername(@Body() data: ValidateUsernameDto) {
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
      const result = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM user_identity WHERE username = ${username} LIMIT 1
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
      return {
        valid: false,
        available: false,
        error: 'Validation check failed',
      };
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
    try {
      const rows = await this.prisma.$queryRaw<Array<{ email: string }>>`
        SELECT u.email FROM user_identity ui
        JOIN auth.users u ON ui.user_id = u.id::text
        WHERE ui.username = ${data.username}
        LIMIT 1
      `;
      return { email: rows[0]?.email ?? null };
    } catch (error) {
      this.logger.error(
        'lookupEmailByUsername failed',
        (error as Error)?.message || error,
      );
      return { email: null };
    }
  }

  @Public()
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @Get('resolve-username/:username')
  @ApiOperation({ summary: 'Resolve a username to its email (public)' })
  async resolveUsername(@Param('username') username: string) {
    // GET alias the portal's username-login flow calls; same resolution as
    // POST username/lookup-email.
    try {
      const rows = await this.prisma.$queryRaw<Array<{ email: string }>>`
        SELECT u.email FROM user_identity ui
        JOIN auth.users u ON ui.user_id = u.id::text
        WHERE ui.username = ${username}
        LIMIT 1
      `;
      return { email: rows[0]?.email ?? null };
    } catch (error) {
      this.logger.error(
        'resolveUsername failed',
        (error as Error)?.message || error,
      );
      return { email: null };
    }
  }
}
