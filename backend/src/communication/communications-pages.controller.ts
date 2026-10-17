import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { COMM_SENDER_ROLES, commTenantOrThrow } from './comm-admin.access';
import { CommunicationPageQueryDto } from './dto/communication-page-query.dto';
import { CommunicationsPagesService } from './communications-pages.service';

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communications/pages')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationsPagesController {
  constructor(private readonly pages: CommunicationsPagesService) {}

  @Get()
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Cursor-paginated communication management list' })
  findPage(@Req() req: Request, @Query() query: CommunicationPageQueryDto) {
    return this.pages.findPage(commTenantOrThrow(req), query);
  }
}
