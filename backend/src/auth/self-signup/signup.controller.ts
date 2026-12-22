import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  Inject,
  NotFoundException,
  Post,
  Req,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { SignupRefusalInterceptor } from '../../signup-integration/signup-refusal.interceptor';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { SkipSubscription } from '../../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../../common/skip-idempotency.decorator';
import { Public } from '../public.decorator';
import { BffRoute } from '../bff-route-mode.decorator';
import {
  BFF_PRIVATE_HEADERS,
  type BffHttpPolicy,
} from '../bff-http-policy.helper';
import { requestCreationFacts } from '../web-ceremonies/session-creation.gate';
import {
  SignupPersonRegisterDto,
  SignupPersonResendDto,
  SignupPersonConfirmDto,
  SignupPersonAcceptedDto,
  SignupPersonConfirmedDto,
} from '../dto/signup-intent-person.dto';
import { SELF_SIGNUP_RUNTIME } from './signup.contract';
import type { SelfSignupService } from './signup.service';
import { assertSignupPractice } from './signup-practice.helper';

export interface SelfSignupRuntime {
  service: SelfSignupService;
  policy: BffHttpPolicy;
  environment: () => Readonly<Record<string, string | undefined>>;
}

/** Candidate only: intentionally absent from AppModule/AuthModule. */
@ApiTags('Auth')
@Public()
@BffRoute('login')
@SkipSubscription()
@SkipIdempotency()
@Throttle({ short: { limit: 20, ttl: 60_000 } })
@UseInterceptors(SignupRefusalInterceptor)
@Controller('auth/self-signup')
export class SelfSignupController {
  constructor(
    @Inject(SELF_SIGNUP_RUNTIME)
    private readonly runtime: SelfSignupRuntime | null,
  ) {}

  @Post('register')
  @HttpCode(200)
  @ApiOperation({ summary: 'Practice-only pre-school person registration' })
  @ProjectedResponse(SignupPersonAcceptedDto)
  register(
    @Body() dto: SignupPersonRegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SignupPersonAcceptedDto> {
    return this.live(req, res).service.register(dto, req.ip ?? '');
  }

  @Post('resend')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Practice-only replacement of a registration confirmation code',
  })
  @ProjectedResponse(SignupPersonAcceptedDto)
  resend(
    @Body() dto: SignupPersonResendDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SignupPersonAcceptedDto> {
    return this.live(req, res).service.resend(dto.email, req.ip ?? '');
  }

  @Post('confirm')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Practice-only single-use registration email confirmation',
  })
  @ProjectedResponse(SignupPersonConfirmedDto)
  confirm(
    @Body() dto: SignupPersonConfirmDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SignupPersonConfirmedDto> {
    return this.live(req, res).service.confirm(
      dto.challenge_id,
      dto.code,
      req.ip ?? '',
    );
  }

  private live(req: Request, res: Response): SelfSignupRuntime {
    res.set(BFF_PRIVATE_HEADERS);
    if (!this.runtime)
      throw new NotFoundException('RELEASE.OPERATION.DISABLED');
    assertSignupPractice(this.runtime.environment());
    const facts = requestCreationFacts(this.runtime.policy, req);
    if (
      facts.authorizationPresent ||
      facts.presentedHandle ||
      !facts.originAllowed ||
      !req.is('application/json')
    )
      throw new ForbiddenException('SELF_SIGNUP_REQUEST_REFUSED');
    return this.runtime;
  }
}
