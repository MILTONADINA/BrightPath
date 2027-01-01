import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  PlatformBillListDto,
  PlatformBillParamDto,
  PublishPlatformQuoteDto,
} from './dto/platform-payment-bill.dto';
import { PlatformPaymentStatusDto } from './dto/platform-payment.dto';
import { PlatformPaymentSchoolService } from './platform-payment-school.service';
import { reachOf } from './platform-school-reach.helper';

/** Feature 93 R-11: what a school owes the platform and the quote it pays. */
@ApiTags('Platform Payments')
@ApiBearerAuth('supabase-jwt')
@Controller('platform-payment-bills')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.OWNER)
@AdmitsSchoolGrant('platform.payment.school_start')
@SkipSubscription()
export class PlatformPaymentBillController {
  constructor(private readonly payments: PlatformPaymentSchoolService) {}

  @ProjectResponseOnto(PlatformBillListDto)
  @Get()
  @Header('Cache-Control', 'no-store')
  @Throttle({ medium: { ttl: 10000, limit: 30 } })
  @ApiOperation({ summary: "List the school's payable platform invoices" })
  @ApiOkResponse({ type: PlatformBillListDto })
  list(@Req() req: RoleScopedRequest) {
    return this.payments.bills(reachOf(req));
  }

  @ProjectResponseOnto(PlatformPaymentStatusDto)
  @Post(':invoiceId/schools/:schoolId/quote')
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @DurableMutation('platform.payment.quote_publish')
  @ApiOperation({ summary: 'Publish the server quote for one payable invoice' })
  @ApiOkResponse({ type: PlatformPaymentStatusDto })
  @ApiNotFoundResponse({ description: 'No such invoice for this school' })
  publish(
    @Req() req: RoleScopedRequest,
    @Param() params: PlatformBillParamDto,
    @Body() _dto: PublishPlatformQuoteDto,
  ) {
    return this.payments.publishQuote(
      reachOf(req),
      params.schoolId,
      params.invoiceId,
    );
  }
}
