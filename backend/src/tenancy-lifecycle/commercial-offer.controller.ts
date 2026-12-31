import { requestGrantPrincipalId } from '../common/request-identity';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AdmitsStoredPlatformOperator } from '../auth/role-grants/operator-grant-admission.helper';
import {
  TenancyLifecycleApproveOfferDto,
  TenancyLifecycleCreateOfferDto,
  TenancyLifecycleListOffersQueryDto,
} from './dto/commercial-offer.dto';
import { CommercialOfferService } from './commercial-offer.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import {
  CommercialOfferPageView,
  CommercialOfferView,
} from './dto/tenancy-lifecycle-response.dto';

/** BP-SAAS-CATALOG-001 operator catalogue (feature 36 FR-008). */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@Controller('platform/commercial-offers')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
@AdmitsStoredPlatformOperator()
export class CommercialOfferController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly offers: CommercialOfferService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List versioned offers (keyset, at most 100 per page)',
  })
  @ApiResponse({
    status: 200,
    type: CommercialOfferPageView,
    description: 'One page of offers',
  })
  async list(
    @Query() query: TenancyLifecycleListOffersQueryDto,
    @Req() req: Request,
  ) {
    await this.authority.assertGranted(
      requestGrantPrincipalId(req),
      'saas.catalog.manage',
      req,
    );
    return this.offers.listForOperator(query);
  }

  @Post()
  @ApiOperation({
    summary: 'Draft one versioned offer (never visible until approved)',
  })
  @ApiResponse({
    status: 201,
    type: CommercialOfferView,
    description: 'Draft recorded (replay returns it)',
  })
  @ApiConflictResponse({ description: 'Intent reuse or a concurrent version' })
  async create(
    @Body() dto: TenancyLifecycleCreateOfferDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'saas.catalog.manage', req);
    return this.offers.createDraft(actor, dto);
  }

  @Post(':offerId/approve')
  @ApiOperation({
    summary: 'Approve a draft offer (approver must differ from author)',
  })
  @ApiParam({ name: 'offerId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: CommercialOfferView,
    description: 'Offer approved and immutable',
  })
  @ApiConflictResponse({ description: 'SAAS.OFFER.APPROVAL_CONFLICT' })
  async approve(
    @Param('offerId', ParseUUIDPipe) offerId: string,
    @Body() _dto: TenancyLifecycleApproveOfferDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'saas.catalog.approve', req);
    return this.offers.approve(actor, offerId);
  }
}
