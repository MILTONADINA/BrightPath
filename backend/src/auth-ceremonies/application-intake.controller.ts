import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  HttpCode,
  Injectable,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { findProtectedField } from './application-intake-policy.helper';
import { ApplicationIntakeService } from './application-intake.service';
import { AuthorizationSnapshotService } from './authorization-snapshot.service';
import {
  CeremonyOperation,
  CeremonyReleaseGuard,
} from './ceremony-release.guard';
import {
  AuthCeremoniesApplicationReceivedDto,
  AuthCeremoniesSubmitApplicationDto,
} from './dto/auth-ceremonies-application.dto';

/** Runs before the validation pipe so a protected field gets its own refusal. */
@Injectable()
export class ApplicationProtectedFieldGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const body: unknown = context.switchToHttp().getRequest<Request>().body;
    if (findProtectedField(body) !== null) {
      // The field name is not echoed: details stay free of applicant data.
      throw new DomainException(
        ErrorCode.APPLICATION_FIELD_PROTECTED,
        'This application cannot include protected personal information.',
      );
    }
    return true;
  }
}

/**
 * FR-005 / FR-016: POST /applications is disabled in release 1; the release
 * guard answers RELEASE.OPERATION.DISABLED before authentication.
 */
@ApiTags('Auth ceremonies')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' })
@Controller('applications')
@CeremonyOperation('BP-APPLICATION-SUBMIT-001')
@UseGuards(CeremonyReleaseGuard, ApplicationProtectedFieldGuard, SupabaseGuard)
@SkipSubscription()
export class ApplicationIntakeController {
  constructor(
    private readonly authz: AuthorizationSnapshotService,
    private readonly intake: ApplicationIntakeService,
  ) {}

  @Post()
  @HttpCode(202)
  @ApiOperation({ summary: 'Submit one minimum-data application (disabled)' })
  @ApiAcceptedResponse({ type: AuthCeremoniesApplicationReceivedDto })
  @ApiUnprocessableEntityResponse({
    description: 'APPLICATION.FIELD.PROTECTED',
  })
  async submit(
    @Req() req: AuthenticatedRequest,
    @Body() body: AuthCeremoniesSubmitApplicationDto,
  ) {
    const snapshot = await this.authz.forRequest(req, {
      subjectId: requireActorId(req.user.sub),
      assurance: 'aal1',
      leafSchoolId: body.organization_id,
    });
    return this.intake.submit(snapshot, body);
  }
}
