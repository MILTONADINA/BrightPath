import { FeeMoneyWrite } from '../finance-collection/finance-collection-capability.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { PrismaService } from '../prisma/prisma.service';
import {
  FeeAdditionDto,
  FeeAdditionPageDto,
  FeeAdditionsQueryDto,
  RecordFeeAdditionDto,
} from './dto/fee-addition.dto';
import { FeePolicyResponses } from './dto/fee-policy.dto';
import {
  approveFeeAddition,
  recordFeeAddition,
  withdrawFeeAddition,
} from './fee-addition.helper';
import { listFeeAdditions } from './fee-addition-list.helper';
import {
  FeePolicyControllerSecurity,
  FeePolicyDraftAuthority,
  FeePolicyDraftReadAuthority,
  FeePolicyPublishAuthority,
  FeePolicyRequest,
  feePolicyScope,
} from './fee-policy-controller.helper';

const actorOf = (req: FeePolicyRequest) => ({
  tenantId: requireTenantId(req.user.tenant_id),
  schools: feePolicyScope(req).organizationIds,
  actorId: requireActorId(req.user.sub),
});

/** FR-019.j: a drafter records an additional fee; a publisher approves it. */
@ApiTags('Finance')
@Controller('finance/fee-additions')
@FeePolicyControllerSecurity()
export class FinanceFeeAdditionsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @FeeMoneyWrite()
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @ApiOperation({ summary: 'Record that a fee is additional to a billed one' })
  @ProjectResponseOnto(FeeAdditionDto)
  @ApiCreatedResponse({ type: FeeAdditionDto })
  @FeePolicyResponses([201, FeeAdditionDto], 400, 404, 409)
  @FeePolicyDraftAuthority()
  record(@Request() req: FeePolicyRequest, @Body() dto: RecordFeeAdditionDto) {
    return recordFeeAddition(this.prisma, actorOf(req), dto);
  }

  @Post(':id/approve')
  @FeeMoneyWrite()
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @ApiOperation({ summary: 'Approve an additional fee (a second person)' })
  @ProjectResponseOnto(FeeAdditionDto)
  @ApiCreatedResponse({ type: FeeAdditionDto })
  @FeePolicyResponses([201, FeeAdditionDto], 400, 404, 409)
  @FeePolicyPublishAuthority()
  approve(
    @Request() req: FeePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return approveFeeAddition(this.prisma, actorOf(req), id);
  }

  @Post(':id/withdraw')
  @FeeMoneyWrite()
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @ApiOperation({ summary: 'Withdraw an additional fee not yet billed' })
  @ProjectResponseOnto(FeeAdditionDto)
  @ApiCreatedResponse({ type: FeeAdditionDto })
  @FeePolicyResponses([201, FeeAdditionDto], 400, 404, 409)
  @FeePolicyDraftAuthority()
  withdraw(
    @Request() req: FeePolicyRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return withdrawFeeAddition(this.prisma, actorOf(req), id);
  }

  @Get()
  @ApiOperation({ summary: 'Additional fees of the schools held (max 100)' })
  @ProjectResponseOnto(FeeAdditionPageDto)
  @ApiOkResponse({ type: FeeAdditionPageDto })
  @FeePolicyResponses([200, FeeAdditionPageDto], 400)
  @FeePolicyDraftReadAuthority()
  list(@Request() req: FeePolicyRequest, @Query() query: FeeAdditionsQueryDto) {
    return listFeeAdditions(this.prisma, actorOf(req), query.cursor);
  }
}
