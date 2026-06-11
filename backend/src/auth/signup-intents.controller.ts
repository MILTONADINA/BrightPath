import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Public } from './public.decorator';
import {
  SignupIntentsService,
  SignupIntentResponse,
} from './signup-intents.service';
import {
  FindSignupIntentQueryDto,
  SendResumeSignupDto,
} from './dto/signup-intent.dto';

/**
 * Pre-tenant signup-intent endpoints. All routes are @Public() (no tenant /
 * auth context yet) and throttled to prevent enumeration / email-bomb abuse.
 */
@ApiTags('Auth')
@Controller('auth/signup-intents')
@UseGuards(SupabaseGuard, RolesGuard)
export class SignupIntentsController {
  constructor(private readonly service: SignupIntentsService) {}

  @Post('send-resume')
  @Public()
  @HttpCode(HttpStatus.OK)
  @Throttle({ short: { limit: 3, ttl: 60000 } })
  @ApiOperation({ summary: 'Re-send the resume-signup email for an intent' })
  sendResume(@Body() dto: SendResumeSignupDto): Promise<{ success: boolean }> {
    return this.service.sendResume(dto.email);
  }

  @Get(':token')
  @Public()
  @Throttle({ short: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Fetch a signup intent by its resume token' })
  @ApiParam({ name: 'token', description: 'Resume token' })
  findByToken(@Param('token') token: string): Promise<SignupIntentResponse> {
    return this.service.findByToken(token);
  }

  @Get()
  @Public()
  @Throttle({ short: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Look up a pending signup intent by email' })
  findByEmail(
    @Query() query: FindSignupIntentQueryDto,
  ): Promise<SignupIntentResponse> {
    return this.service.findByEmail(query.email, query.status);
  }
}
