import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinanceMessageTemplatesService } from './finance-message-templates.service';
import {
  CreateMessageTemplateDto,
  UpdateMessageTemplateDto,
} from './dto/message-template.dto';
import { MessageTemplatePageQueryDto } from './dto/message-template-page-query.dto';
import { MessageTemplatePageResponseDto } from './dto/finance-page-response.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantWideBillingAuthority } from './billing-tenant-wide.guard';
import { requireActorId } from '../common/require-actor-id';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/message-templates')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceMessageTemplatesController {
  constructor(private readonly templates: FinanceMessageTemplatesService) {}

  private sub(req: RoleScopedRequest): string {
    requireTenantWideBillingAuthority(req);
    return requireActorId(req.user?.sub);
  }

  @Get()
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List message templates (one bounded page)' })
  @ApiOkResponse({ type: MessageTemplatePageResponseDto })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: MessageTemplatePageQueryDto,
  ) {
    return this.templates.list(this.sub(req), query);
  }

  @Post()
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Create a message template' })
  create(@Req() req: RoleScopedRequest, @Body() dto: CreateMessageTemplateDto) {
    return this.templates.create(this.sub(req), dto);
  }

  @Patch(':id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Update a message template' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMessageTemplateDto,
  ) {
    return this.templates.update(this.sub(req), id, dto);
  }

  @Delete(':id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Delete a message template' })
  @ApiParam({ name: 'id', format: 'uuid' })
  remove(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.templates.remove(this.sub(req), id);
  }
}
