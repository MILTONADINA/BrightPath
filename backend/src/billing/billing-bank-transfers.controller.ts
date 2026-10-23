import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BillingBankTransfersService } from './billing-bank-transfers.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreatePaymentEventDto,
  ListBankTransfersQueryDto,
  VerifyBankTransferDto,
} from './dto/bank-transfer.dto';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

const FIN_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.OWNER,
];

/**
 * Bank-transfer verification + payment-event audit log. tenant_id and the
 * reviewer/creator are always derived from the JWT.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingBankTransfersController {
  constructor(private readonly svc: BillingBankTransfersService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  @Get('bank-transfers')
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'List bank-transfer requests for the tenant (optional status)',
  })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: ListBankTransfersQueryDto,
  ) {
    return this.svc.list(
      this.sub(req),
      query,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope,
    );
  }

  @Patch('bank-transfers/:requestId/:action')
  @HttpCode(HttpStatus.OK)
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Verify or reject a bank-transfer request' })
  @ApiParam({ name: 'requestId', format: 'uuid' })
  @ApiParam({ name: 'action', enum: ['verify', 'reject'] })
  review(
    @Req() req: RoleScopedRequest,
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Param('action') action: string,
    @Body() dto: VerifyBankTransferDto,
  ) {
    if (action !== 'verify' && action !== 'reject') {
      throw new BadRequestException('action must be verify or reject');
    }
    return this.svc.review(
      this.sub(req),
      requestId,
      action,
      dto,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope,
    );
  }

  @Post('payment-events')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Append a payment-event audit row' })
  logPaymentEvent(
    @Req() req: RoleScopedRequest,
    @Body() dto: CreatePaymentEventDto,
  ) {
    return this.svc.logPaymentEvent(
      this.sub(req),
      dto,
      requireTenantId(req.user?.tenant_id),
    );
  }
}
