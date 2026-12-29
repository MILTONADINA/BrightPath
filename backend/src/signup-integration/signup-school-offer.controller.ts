import {
  Controller,
  Get,
  Inject,
  NotFoundException,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleasePendingRegistration } from '../common/decorators/release-pending-registration.decorator';
import { requestGrantPrincipalId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  SCHOOL_STANDING,
  SchoolStanding,
} from '../school-standing/school-standing.service';
import { SignupSchoolOfferDto } from './signup-school-offer.dto';
import { SignupSchoolOfferService } from './signup-school-offer.service';

/** The caller's own school only; no identifier is accepted. */
@ApiTags('Practice signup')
@ApiBearerAuth('supabase-jwt')
@ReleasePendingRegistration()
@UseGuards(SupabaseGuard)
@Controller('practice/school-offer')
export class SignupSchoolOfferController {
  constructor(
    private readonly offers: SignupSchoolOfferService,
    @Inject(SCHOOL_STANDING) private readonly standing: SchoolStanding,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'This school trial terms and price, for its owner of record',
  })
  @ProjectedResponse(SignupSchoolOfferDto)
  read(@Req() req: Request): Promise<SignupSchoolOfferDto> {
    const code = 'RELEASE.OPERATION.DISABLED';
    if (!this.standing.active())
      throw new NotFoundException({ code, message: code });
    return this.offers.read(
      req.user?.tenant_id ?? '',
      requestGrantPrincipalId(req),
    );
  }
}
