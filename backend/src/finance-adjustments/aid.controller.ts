import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  FinanceAdjustmentsOperation,
  type FinanceAdjustmentsPrincipal,
} from './finance-adjustments-admission.guard';
import { FinanceAdjustmentsActor } from './finance-adjustments-principal.decorator';
import {
  FinanceAdjustmentsControllerDocs,
  FinanceAdjustmentsMutationDocs,
} from './finance-adjustments-swagger.helper';
import { AidIntakeService } from './aid-intake.service';
import { AidAwardsService } from './aid-awards.service';
import { AidAppealsService } from './aid-appeals.service';
import {
  FinanceAdjustmentsAidAppealDecisionDto,
  FinanceAdjustmentsAidAppealDto,
  FinanceAdjustmentsAidApplicationDto,
  FinanceAdjustmentsAidCreditDto,
  FinanceAdjustmentsAidDecisionDto,
  FinanceAdjustmentsAidPolicyDto,
  FinanceAdjustmentsAidRecordResponseDto,
} from './dto/finance-adjustments-aid.dto';

const Mutation = () => Throttle({ long: { limit: 20, ttl: 60_000 } });

/** Aid policy, application, decision, credit and appeal as separate states (dark). */
@ApiTags('Aid')
@FinanceAdjustmentsControllerDocs()
@Controller('aid')
export class AidController {
  constructor(
    private readonly intake: AidIntakeService,
    private readonly awards: AidAwardsService,
    private readonly appeals: AidAppealsService,
  ) {}

  @Post('policies')
  @Mutation()
  @FinanceAdjustmentsOperation('aid.policy.publish')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({ summary: 'Publish or supersede one aid policy' })
  @ApiCreatedResponse({ type: FinanceAdjustmentsAidRecordResponseDto })
  publish(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsAidPolicyDto,
  ) {
    return this.intake.publishPolicy(p, dto);
  }

  @Post('applications')
  @Mutation()
  @FinanceAdjustmentsOperation('aid.application.submit')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary: 'Submit one minimum-data aid application (no award inference)',
  })
  @ApiCreatedResponse({ type: FinanceAdjustmentsAidRecordResponseDto })
  apply(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsAidApplicationDto,
  ) {
    return this.intake.submitApplication(p, dto);
  }

  @Post('decisions')
  @Mutation()
  @FinanceAdjustmentsOperation('aid.decision.record')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({ summary: 'Record one human, reasoned aid decision' })
  @ApiCreatedResponse({ type: FinanceAdjustmentsAidRecordResponseDto })
  decide(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsAidDecisionDto,
  ) {
    return this.awards.decide(p, dto);
  }

  @Post('credits')
  @Mutation()
  @FinanceAdjustmentsOperation('aid.credit.apply')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary: 'Apply one exact credit from an award to an obligation',
  })
  @ApiCreatedResponse({ type: FinanceAdjustmentsAidRecordResponseDto })
  credit(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsAidCreditDto,
  ) {
    return this.awards.applyCredit(p, dto);
  }

  @Post('appeals')
  @Mutation()
  @FinanceAdjustmentsOperation('aid.appeal.submit')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({ summary: 'Appeal an aid decision without rewriting it' })
  @ApiCreatedResponse({ type: FinanceAdjustmentsAidRecordResponseDto })
  appeal(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Body() dto: FinanceAdjustmentsAidAppealDto,
  ) {
    return this.appeals.submit(p, dto);
  }

  @Post('appeals/:id/decide')
  @HttpCode(200)
  @Mutation()
  @FinanceAdjustmentsOperation('aid.appeal.decide')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary: 'Decide an appeal (decider differs from the original decider)',
  })
  @ApiOkResponse({ type: FinanceAdjustmentsAidRecordResponseDto })
  decideAppeal(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FinanceAdjustmentsAidAppealDecisionDto,
  ) {
    return this.appeals.decide(p, id, dto);
  }
}
