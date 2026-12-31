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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { authorityActorOf } from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationMerchantBindingsService } from './organization-merchant-bindings.service';
import {
  InstitutionModelMerchantBindingApproveDto,
  InstitutionModelMerchantBindingDto,
  InstitutionModelMerchantBindingPageDto,
  InstitutionModelMerchantBindingProposeDto,
  InstitutionModelOptionalLeafPageQueryDto,
  InstitutionModelRevocationDto,
} from './dto/organization-authority.dto';

const IDEMPOTENCY = {
  name: 'Idempotency-Key',
  required: true,
  description: 'Same value as intent_id.',
};

/**
 * FR-013 / FR-014 merchant bindings: maker proposes, a different principal
 * approves the exact reviewed digest. Each act needs its named school grant,
 * and every proposal is refused until a provider operation is admitted.
 */
@ApiTags('Organization authority')
@ApiBearerAuth('supabase-jwt')
@Controller('organization/merchant-bindings')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class OrganizationMerchantBindingsController {
  constructor(private readonly bindings: OrganizationMerchantBindingsService) {}

  @Post()
  @ApiHeader(IDEMPOTENCY)
  @ApiOperation({
    summary:
      'Propose a merchant binding for one exact leaf and admitted provider operation (maker)',
  })
  @ApiCreatedResponse({ type: InstitutionModelMerchantBindingDto })
  @ApiForbiddenResponse({ description: 'No exact-leaf propose grant' })
  @ApiConflictResponse({ description: 'Intent reused for a different request' })
  @ApiUnprocessableEntityResponse({
    description: 'MERCHANT.PROVIDER_OPERATION.NOT_ADMITTED',
  })
  propose(
    @Req() req: AuthenticatedRequest,
    @Body() dto: InstitutionModelMerchantBindingProposeDto,
  ) {
    return this.bindings.propose(authorityActorOf(req), dto);
  }

  @Get()
  @ApiOperation({
    summary:
      'List bindings of explicitly authorized leaves only (keyset, limit <= 100; references masked)',
  })
  @ApiOkResponse({ type: InstitutionModelMerchantBindingPageDto })
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: InstitutionModelOptionalLeafPageQueryDto,
  ) {
    return this.bindings.list(authorityActorOf(req), query);
  }

  @Post(':id/approval')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiHeader(IDEMPOTENCY)
  @ApiOperation({
    summary:
      'Approve the exact reviewed binding (approver must differ from the maker)',
  })
  @ApiCreatedResponse({ type: InstitutionModelMerchantBindingDto })
  @ApiForbiddenResponse({
    description: 'No approve grant, or MERCHANT.BINDING.SELF_APPROVAL',
  })
  @ApiNotFoundResponse({ description: 'Binding not found in that leaf' })
  @ApiConflictResponse({
    description: 'Substituted, no longer proposed, or concurrent change',
  })
  @ApiUnprocessableEntityResponse({ description: 'MERCHANT.OWNER.UNVERIFIED' })
  approve(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstitutionModelMerchantBindingApproveDto,
  ) {
    return this.bindings.approve(authorityActorOf(req), id, dto);
  }

  @Post(':id/revocation')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiHeader(IDEMPOTENCY)
  @ApiOperation({
    summary:
      'Revoke a proposed or active binding; new initiations deny, in-flight effects keep their identity',
  })
  @ApiCreatedResponse({ type: InstitutionModelMerchantBindingDto })
  @ApiForbiddenResponse({ description: 'No exact-leaf revoke grant' })
  @ApiNotFoundResponse({ description: 'Binding not found in that leaf' })
  @ApiConflictResponse({ description: 'Already revoked' })
  revoke(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstitutionModelRevocationDto,
  ) {
    return this.bindings.revoke(authorityActorOf(req), id, dto);
  }
}
