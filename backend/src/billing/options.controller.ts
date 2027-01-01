import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { OptionDutyGuard, OptionPublisherGuard } from './option-duty.guard';
import { OptionLearnerGuard } from './option-learner.guard';
import { selectionReplayView } from './option-replay.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { OptionPageDto, OptionAnswerDto } from './options-page.dto';
import { OptionsService } from './options.service';
import {
  DraftOption,
  OptionsQuery,
  OptionRef,
  SelectOption,
  PublishOption,
} from './options.dto';

@ApiTags('Subject options')
@ApiBearerAuth('supabase-jwt')
@Controller('subject-options')
@UseGuards(SupabaseGuard)
export class OptionsController {
  constructor(private readonly options: OptionsService) {}
  @Get()
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability('BP-ENROLMENT-CREATE-001', 'BP-ACADEMIC-SUBJECT-001')
  @ApiOperation({ summary: 'Browse school options and named pickers' })
  @ProjectedResponse(OptionPageDto)
  list(@Req() req: SchoolCapabilityRequest, @Query() q: OptionsQuery) {
    return this.options.list(req, q);
  }
  @Post('draft')
  @ProjectedResponse(OptionAnswerDto, { created: true })
  @DurableMutation('academic.options.draft')
  @UseGuards(SchoolCapabilityGuard, OptionDutyGuard)
  @SchoolCapability('BP-ACADEMIC-SUBJECT-001')
  @ApiOperation({ summary: 'Record an option group draft' })
  draft(@Req() req: SchoolCapabilityRequest, @Body() d: DraftOption) {
    return this.options.draft(req, d);
  }
  @Post('publish')
  @ProjectedResponse(OptionAnswerDto, { created: true })
  @DurableMutation('academic.options.publish')
  @UseGuards(SchoolCapabilityGuard, OptionDutyGuard, OptionPublisherGuard)
  @SchoolCapability('BP-ACADEMIC-SUBJECT-001')
  @ApiOperation({ summary: 'Publish a reviewed option group' })
  publish(@Req() req: SchoolCapabilityRequest, @Body() d: PublishOption) {
    return this.options.publish(req, d);
  }
  @Post('select')
  @ProjectedResponse(OptionAnswerDto, { created: true })
  @DurableMutation('academic.options.select')
  @ReplayedThrough(selectionReplayView)
  @UseGuards(SchoolCapabilityGuard, OptionDutyGuard)
  @SchoolCapability('BP-ENROLMENT-CREATE-001')
  @ApiOperation({ summary: 'Register confirmed subject choices' })
  select(@Req() req: SchoolCapabilityRequest, @Body() d: SelectOption) {
    return this.options.select(req, d, false);
  }
  @Post('confirm')
  @ProjectedResponse(OptionAnswerDto, { created: true })
  @DurableMutation('academic.options.confirm')
  @ReplayedThrough(selectionReplayView)
  @UseGuards(SchoolCapabilityGuard, OptionDutyGuard)
  @SchoolCapability('BP-ENROLMENT-CREATE-001')
  @ApiOperation({ summary: 'Confirm learner proposal' })
  confirm(@Req() req: SchoolCapabilityRequest, @Body() d: OptionRef) {
    return this.options.transition(req, d, false);
  }
  @Post('withdraw')
  @ProjectedResponse(OptionAnswerDto, { created: true })
  @DurableMutation('academic.options.withdraw')
  @UseGuards(SchoolCapabilityGuard, OptionDutyGuard)
  @SchoolCapability('BP-ENROLMENT-CREATE-001')
  @ApiOperation({ summary: 'Withdraw a selection and its enrolments' })
  withdraw(@Req() req: SchoolCapabilityRequest, @Body() d: OptionRef) {
    return this.options.transition(req, d, true);
  }
  @Get('mine')
  @UseGuards(OptionLearnerGuard)
  @ApiOperation({ summary: 'Browse published options for the linked learner' })
  @ProjectedResponse(OptionPageDto)
  mine(@Req() req: SchoolCapabilityRequest, @Query() q: OptionsQuery) {
    return this.options.list(req, q, true);
  }
  @Post('propose')
  @UseGuards(OptionLearnerGuard)
  @ProjectedResponse(OptionAnswerDto, { created: true })
  @DurableMutation('academic.options.propose')
  @ReplayedThrough(selectionReplayView)
  @ApiOperation({ summary: 'Propose choices for the linked learner' })
  propose(@Req() req: SchoolCapabilityRequest, @Body() d: SelectOption) {
    return this.options.select(req, d, true);
  }
}
