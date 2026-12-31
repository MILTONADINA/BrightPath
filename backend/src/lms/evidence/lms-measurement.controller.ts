import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiForbiddenResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { MeasurementReview } from './lms-measurement-review.service';
import {
  LmsEvidenceReceiptDto,
  MeasurementPageDto,
  MeasurementWindowDto,
  RecordMeasurementDto,
} from './lms-measurement.dto';

@Injectable()
class MeasurementAssignmentGuard implements CanActivate {
  constructor(private readonly review: MeasurementReview) {}
  canActivate(context: ExecutionContext) {
    return this.review.canActivate(context);
  }
}

@ApiTags('LMS measurement evidence')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({
  description: 'Release-tooling assignment and school grant required',
})
@ApiNotFoundResponse({ description: 'Unknown retained run' })
@ApiConflictResponse({ description: 'Evidence unavailable or conflicting' })
@Controller('lms/measurement-evidence')
@UseGuards(SupabaseGuard, MeasurementAssignmentGuard)
export class LmsMeasurementController {
  constructor(private readonly review: MeasurementReview) {}

  @Get()
  @ApiOperation({ summary: 'List assigned retained measurement runs' })
  @ProjectedResponse(MeasurementPageDto)
  list(@Query() query: MeasurementWindowDto): MeasurementPageDto {
    return this.review.list(query.after);
  }

  @Post()
  @ApiOperation({
    summary: 'Record a retained run without activating the journey',
  })
  @ProjectedResponse(LmsEvidenceReceiptDto, { created: true })
  record(@Body() body: RecordMeasurementDto): Promise<LmsEvidenceReceiptDto> {
    return this.review.record(body);
  }
}
