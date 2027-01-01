import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { SignupRefusalInterceptor } from './signup-refusal.interceptor';
import { Public } from '../auth/public.decorator';
import { BffRoute } from '../auth/bff-route-mode.decorator';
import { ReleasePendingRegistration } from '../common/decorators/release-pending-registration.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { CredentialChannels } from '../common/guards/credential-channel.decorator';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  SIGNUP_PERSON_BFF_RUNTIME,
  type SignupPersonBffRuntime,
} from './signup-person-bff.runtime';
import {
  SignupBffConfirmDto,
  SignupBffProgressDto,
  SignupBffRegisterDto,
  SignupBffSchoolDto,
  SignupBffSchoolOpenedDto,
} from './signup-person-bff.dto';
import {
  bootstrapSignup,
  openSignupSchool,
  resumeSignup,
  signupRequest,
} from './signup-person-bff-http.helper';

@ApiTags('Practice signup')
@ReleasePendingRegistration()
@Public()
@SkipSubscription()
@SkipIdempotency()
@CredentialChannels('BFF_SESSION')
@Throttle({ short: { limit: 20, ttl: 60_000 } })
@UseInterceptors(SignupRefusalInterceptor)
@Controller('practice/signup')
export class SignupPersonBffController {
  constructor(
    @Inject(SIGNUP_PERSON_BFF_RUNTIME)
    private readonly runtime: SignupPersonBffRuntime | null,
  ) {}

  @Post('bootstrap')
  @BffRoute('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Create restricted pre-school HttpOnly custody' })
  @ProjectedResponse(SignupBffProgressDto)
  bootstrap(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SignupBffProgressDto> {
    return bootstrapSignup(this.runtime, req, res);
  }
  @Get('resume')
  @BffRoute('handle')
  @ApiOperation({ summary: 'Resume only this server-held signup intent' })
  @ProjectedResponse(SignupBffProgressDto)
  resume(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SignupBffProgressDto> {
    return resumeSignup(this.runtime, req, res);
  }
  @Post('register')
  @BffRoute('handle')
  @HttpCode(200)
  @ApiOperation({ summary: 'Register a person in the bound signup intent' })
  @ProjectedResponse(SignupBffProgressDto)
  register(
    @Body() dto: SignupBffRegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SignupBffProgressDto> {
    const { runtime, handle } = signupRequest(this.runtime, req, res);
    return runtime.service.register(handle, dto, req.ip ?? '');
  }
  @Post('confirm')
  @BffRoute('handle')
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirm the challenge held by this signup intent' })
  @ProjectedResponse(SignupBffProgressDto)
  confirm(
    @Body() dto: SignupBffConfirmDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SignupBffProgressDto> {
    const { runtime, handle } = signupRequest(this.runtime, req, res);
    return runtime.service.confirm(handle, dto.code, req.ip ?? '');
  }
  @Post('school')
  @BffRoute('handle')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Open the confirmed person school and replace signup custody',
  })
  @ProjectedResponse(SignupBffSchoolOpenedDto)
  school(
    @Body() dto: SignupBffSchoolDto,
    @Headers('idempotency-key') intent: string | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SignupBffSchoolOpenedDto> {
    return openSignupSchool(this.runtime, req, res, dto, intent ?? '');
  }
}
