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
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FinanceMessageTemplatesService } from './finance-message-templates.service';
import {
  CreateMessageTemplateDto,
  UpdateMessageTemplateDto,
} from './dto/message-template.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/message-templates')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceMessageTemplatesController {
  constructor(private readonly templates: FinanceMessageTemplatesService) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Get()
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List message templates' })
  @ApiQuery({ name: 'type', required: false })
  list(@Req() req: Request, @Query('type') type?: string) {
    return this.templates.list(this.sub(req), type);
  }

  @Post()
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Create a message template' })
  create(@Req() req: Request, @Body() dto: CreateMessageTemplateDto) {
    return this.templates.create(this.sub(req), dto);
  }

  @Patch(':id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Update a message template' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMessageTemplateDto,
  ) {
    return this.templates.update(this.sub(req), id, dto);
  }

  @Delete(':id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Delete a message template' })
  @ApiParam({ name: 'id', format: 'uuid' })
  remove(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.templates.remove(this.sub(req), id);
  }
}
