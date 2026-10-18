import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FinanceIdempotencyService } from './finance-idempotency.service';
import {
  IdempotencyCheckDto,
  IdempotencyRecordDto,
} from './dto/idempotency.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

const BILLING_ROLES = [
  UserRole.ADMIN,
  UserRole.OWNER,
  UserRole.FINANCE,
  UserRole.BURSAR,
];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/idempotency')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceIdempotencyController {
  constructor(private readonly idempotency: FinanceIdempotencyService) {}

  private sub(req: Request): string {
    return requireActorId(req.user?.sub);
  }

  @Post('check')
  // read-style POST (no resource created) → 200.
  @HttpCode(HttpStatus.OK)
  @Roles(...BILLING_ROLES)
  @ApiOperation({
    summary: 'Check whether an idempotency key already executed',
  })
  check(@Req() req: Request, @Body() dto: IdempotencyCheckDto) {
    return this.idempotency.check(this.sub(req), dto);
  }

  @Post('record')
  @HttpCode(HttpStatus.OK)
  @Roles(...BILLING_ROLES)
  @ApiOperation({ summary: 'Record an idempotency key + memoized result' })
  record(@Req() req: Request, @Body() dto: IdempotencyRecordDto) {
    return this.idempotency.record(this.sub(req), dto);
  }
}
