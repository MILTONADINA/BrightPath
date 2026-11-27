import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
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
import { SendResumeSignupDto } from './dto/signup-intent.dto';
import { ProjectedResponse } from '../common/validation/response-projection';
import { ApiDtoErrorsSignupIntentResponseDto } from './dto/signup-intent-response.dto';
import { ApiDtoErrorsSuccessResponseDto } from './dto/auth-common-response.dto';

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
  @ProjectedResponse(ApiDtoErrorsSuccessResponseDto)
  sendResume(@Body() dto: SendResumeSignupDto): Promise<{ success: boolean }> {
    return this.service.sendResume(dto.email);
  }

  // NOTE: there is deliberately NO lookup-by-email route. The response
  // includes the resume token, so a public by-email lookup would hand any
  // caller who knows an email that user's resume credential (onboarding
  // hijack) and would enumerate which emails have started signup. The only
  // email-keyed action is send-resume above, which emails the link to the
  // address owner and anti-enumerates by always returning success.
  @Get(':token')
  @Public()
  @Throttle({ short: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Fetch a signup intent by its resume token' })
  @ProjectedResponse(ApiDtoErrorsSignupIntentResponseDto)
  @ApiParam({ name: 'token', description: 'Resume token' })
  findByToken(@Param('token') token: string): Promise<SignupIntentResponse> {
    return this.service.findByToken(token);
  }
}
