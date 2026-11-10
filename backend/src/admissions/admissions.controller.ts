import {
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/public.decorator';
import { AdmissionsDisabledOperationDto } from './dto/admissions-disabled-operation.dto';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { admissionsOperationDisabledError } from './admissions-release-profile';

/**
 * Admissions routes whose operations are not admitted by FIRST_SCHOOL_PORTAL_V1
 * (features/feature-04-admissions.md, FR-017). AdmissionsReleaseGuard refuses
 * each one with RELEASE.OPERATION.DISABLED before any pipe or domain read; the
 * handler bodies refuse too, so no path reaches a success response. Rows with no
 * route in the spec (for example BP-APPLICATION-REVIEW-001) are absent.
 */
@ApiTags('Admissions')
@Controller()
@UseGuards(AdmissionsReleaseGuard)
export class AdmissionsController {
  @Post('admissions/applications/:id/decision')
  @HttpCode(201)
  @ApiBearerAuth()
  @AdmissionsOperation('BP-ADMISSION-DECIDE-001')
  @ApiOperation({
    summary: 'Record an admission decision (disabled in this release profile)',
  })
  @ApiParam({ name: 'id', description: 'Application id' })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: operation not admitted',
  })
  recordDecision(
    @Param('id') _id: string,
    @Body() _dto: AdmissionsDisabledOperationDto,
  ): Promise<never> {
    return Promise.reject(
      admissionsOperationDisabledError('BP-ADMISSION-DECIDE-001'),
    );
  }

  @Post('admissions/offers/:id/response')
  @HttpCode(201)
  @ApiBearerAuth()
  @AdmissionsOperation('BP-OFFER-RESPOND-001')
  @ApiOperation({
    summary: 'Respond to an admission offer (disabled in this release profile)',
  })
  @ApiParam({ name: 'id', description: 'Offer id' })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: operation not admitted',
  })
  respondToOffer(
    @Param('id') _id: string,
    @Body() _dto: AdmissionsDisabledOperationDto,
  ): Promise<never> {
    return Promise.reject(
      admissionsOperationDisabledError('BP-OFFER-RESPOND-001'),
    );
  }

  @Public()
  @Post('public/leads')
  @HttpCode(202)
  @AdmissionsOperation('BP-LEAD-CAPTURE-001')
  @ApiOperation({
    summary: 'Public lead capture (disabled in this release profile)',
  })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: operation not admitted',
  })
  captureLead(@Body() _dto: AdmissionsDisabledOperationDto): Promise<never> {
    return Promise.reject(
      admissionsOperationDisabledError('BP-LEAD-CAPTURE-001'),
    );
  }

  @Post('leads/:id/follow-ups')
  @HttpCode(201)
  @ApiBearerAuth()
  @AdmissionsOperation('BP-LEAD-FOLLOWUP-001')
  @ApiOperation({
    summary: 'Record a lead follow-up (disabled in this release profile)',
  })
  @ApiParam({ name: 'id', description: 'Lead id' })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: operation not admitted',
  })
  recordLeadFollowUp(
    @Param('id') _id: string,
    @Body() _dto: AdmissionsDisabledOperationDto,
  ): Promise<never> {
    return Promise.reject(
      admissionsOperationDisabledError('BP-LEAD-FOLLOWUP-001'),
    );
  }
}
