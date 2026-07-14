import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SmsMessagesService } from './sms-messages.service';
import { SmsMessagesQueryDto } from './dto/sms-messages-query.dto';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';

const READ_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.TEACHER,
] as const;

/** Read surfaces for logged SMS broadcasts and their aggregate counters. */
@ApiTags('SMS')
@ApiBearerAuth('supabase-jwt')
@Controller('sms')
@UseGuards(SupabaseGuard, RolesGuard)
export class SmsMessagesController {
  constructor(private readonly service: SmsMessagesService) {}

  @Get('messages')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'List logged SMS messages for the tenant' })
  messages(
    @Query() query: SmsMessagesQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.messages(req.user.sub, query);
  }

  @Get('stats')
  @Roles(...READ_ROLES)
  @ApiOperation({ summary: 'Aggregate SMS delivery statistics for the tenant' })
  stats(@Req() req: AuthenticatedRequest) {
    return this.service.stats(req.user.sub);
  }
}
