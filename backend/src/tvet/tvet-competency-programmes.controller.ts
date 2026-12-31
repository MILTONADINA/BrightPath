import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { tvetCompetencyRequest } from './competency/tvet-competency-controller.helper';
import { TvetCompetencyProgrammeReferencesService } from './competency/tvet-competency-programme-references.service';
import { TvetCompetencyCreateProgrammeReferenceDto } from './dto/tvet-competency-versions.dto';
import { TvetCompetencyProgrammeReferenceView } from './dto/tvet-competency-response.dto';
import {
  TvetCompetencyGrant,
  TvetCompetencyGrantGuard,
} from './competency/tvet-competency-grant.guard';

/** Feature 91 (FR-015): programmes reference exact unit versions. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Capability not granted (COMPETENCY.CAPABILITY_NOT_GRANTED)',
})
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet')
@UseGuards(SupabaseGuard, TvetCompetencyGrantGuard)
export class TvetCompetencyProgrammesController {
  constructor(
    private readonly service: TvetCompetencyProgrammeReferencesService,
  ) {}

  @Post('programs/:programId/unit-references')
  @HttpCode(HttpStatus.CREATED)
  @TvetCompetencyGrant('body', 'tvet.competency.programme_reference.create')
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Reference an exact unit version from a programme' })
  @ApiParam({ name: 'programId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: TvetCompetencyProgrammeReferenceView,
    description: 'The programme reference',
  })
  @ApiResponse({
    status: 422,
    description: 'COMPETENCY.UNIT_WRONG_SCHOOL_REFERENCE',
  })
  createReference(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() dto: TvetCompetencyCreateProgrammeReferenceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.service.createProgrammeReference(
      tenantId,
      programId,
      dto,
      actor,
    );
  }
}
