import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { accommodationActor } from './tertiary-accommodation.actor';
import {
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionRequirement,
} from '../finance-collection/applicability/finance-collection-applicability.guard';
import {
  FinanceCollectionCapabilityGuard,
  RequiresFinanceCollectionCapability,
} from '../finance-collection/finance-collection-capability.guard';
import { AccommodationChargeDto } from './dto/tertiary-accommodation.dto';
import { AccommodationChargeViewDto } from './dto/tertiary-accommodation-response.dto';
import { TertiaryAccommodationChargeService } from './tertiary-accommodation-charge.service';

/**
 * Feature 06 FR-016 (J104, O81): the only way accommodation money is created.
 * It is finance authority, not a hostel capability, so the person who
 * allocates a bed does not thereby bill it. It issues an invoice, so it is
 * refused until the ledger's invoice-issue row is applicable.
 */
@ApiTags('Tertiary Accommodation')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/hostel-allocations')
@FinanceCollectionRequirement('BP-INVOICE-ISSUE-001')
@UseGuards(
  SupabaseGuard,
  FinanceCollectionApplicabilityGuard,
  FinanceCollectionCapabilityGuard,
)
export class TertiaryAccommodationChargeController {
  constructor(private readonly charges: TertiaryAccommodationChargeService) {}

  @Post(':id/charge')
  @HttpCode(201)
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @RequiresFinanceCollectionCapability('finance.invoice.issue')
  @ProjectResponseOnto(AccommodationChargeViewDto)
  @ApiOperation({
    summary: 'Issue the accommodation invoice of one allocation in the ledger',
  })
  @ApiResponse({ status: 201, type: AccommodationChargeViewDto })
  @ApiResponse({ status: 404, description: 'Allocation or version not found' })
  @ApiResponse({ status: 409, description: 'Already charged differently' })
  @ApiResponse({
    status: 422,
    description: 'Version cannot bill accommodation',
  })
  charge(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AccommodationChargeDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.charges.charge(accommodationActor(req), id, dto);
  }
}
