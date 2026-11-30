import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  FinanceAdjustmentsOperation,
  type FinanceAdjustmentsPrincipal,
} from './finance-adjustments-admission.guard';
import { FinanceAdjustmentsActor } from './finance-adjustments-principal.decorator';
import {
  FinanceAdjustmentsControllerDocs,
  FinanceAdjustmentsMutationDocs,
} from './finance-adjustments-swagger.helper';
import { AidAwardSponsorshipsService } from './aid-award-sponsorships.service';
import {
  FinanceAdjustmentsAidRecordResponseDto,
  FinanceAdjustmentsAidSponsorLinkDto,
} from './dto/finance-adjustments-aid.dto';
import { ProjectedResponse } from '../common/validation/response-projection';
import { FinanceAdjustmentsIntentOnlyDto } from './dto/finance-adjustments-policy.dto';

/** Records which sponsor relationship funded an existing award, and revokes a wrong link (dark). */
@ApiTags('Aid')
@FinanceAdjustmentsControllerDocs()
@Controller('aid')
export class AidAwardSponsorshipsController {
  constructor(private readonly sponsorships: AidAwardSponsorshipsService) {}

  @Post('decisions/:id/sponsorships')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('aid.award.sponsor_link')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary:
      'Link one existing aid award to the sponsor relationship that funds it',
  })
  @ProjectedResponse(FinanceAdjustmentsAidRecordResponseDto, { created: true })
  link(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FinanceAdjustmentsAidSponsorLinkDto,
  ) {
    return this.sponsorships.link(p, id, dto);
  }

  @Post('sponsorships/:id/revoke')
  @HttpCode(200)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @FinanceAdjustmentsOperation('aid.award.sponsor_link_revoke')
  @FinanceAdjustmentsMutationDocs()
  @ApiOperation({
    summary: 'Revoke one wrong sponsor link; the sponsor loses read at once',
  })
  @ProjectedResponse(FinanceAdjustmentsAidRecordResponseDto)
  revoke(
    @FinanceAdjustmentsActor() p: FinanceAdjustmentsPrincipal,
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: FinanceAdjustmentsIntentOnlyDto,
  ) {
    return this.sponsorships.revoke(p, id, dto);
  }
}
