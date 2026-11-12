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
 * route in the spec (for example BP-APPLICATION-REVIEW-001) are absent. The lead
 * routes live in AdmissionsLeadController and AdmissionsLeadPublicController.
 */
@ApiTags('Admissions')
@Controller()
@UseGuards(AdmissionsReleaseGuard)
export class AdmissionsController {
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
}
