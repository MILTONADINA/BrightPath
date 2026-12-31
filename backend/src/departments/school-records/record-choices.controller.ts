import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  RecordChoicePageDto,
  RecordChoiceQueryDto,
} from './record-choices.dto';
import { RecordChoicesService } from './record-choices.service';
import { requireReader, type ActorRequest } from './school-record-actor.helper';

/** SR-011, FR-020. No role admits: the service asks the grant or nomination. */
@ApiTags('Departments')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'No drafting grant or nomination' })
@Controller('school-records/choices')
@UseGuards(SupabaseGuard)
export class RecordChoicesController {
  constructor(private readonly choices: RecordChoicesService) {}

  @Get()
  @ApiOperation({ summary: 'People and names a record screen may choose' })
  @ProjectedResponse(RecordChoicePageDto)
  list(@Query() query: RecordChoiceQueryDto, @Req() req: ActorRequest) {
    return this.choices.list(requireReader(req), query);
  }
}
