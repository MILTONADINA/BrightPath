import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { COMM_SENDER_ROLES } from './comm-admin.access';
import { commTenantOrThrow } from './comm-admin.access';
import { CommunicationTemplatesReadService } from './communication-templates-read.service';
import { CommunicationListQueryDto } from './dto/communication-list-query.dto';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication/templates')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...COMM_SENDER_ROLES)
export class CommunicationTemplatesReadController {
  constructor(private readonly service: CommunicationTemplatesReadService) {}

  @Get()
  @ApiOperation({ summary: 'List communication templates for the caller' })
  @ApiResponse({ status: 200, description: 'Communication template list' })
  async list(
    @Request() req: AuthenticatedRequest,
    @Query() query: CommunicationListQueryDto,
  ) {
    return this.service.list(req.user.sub, query, commTenantOrThrow(req));
  }
}
