import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { MiscSmsTemplatesService } from './misc-sms-templates.service';
import {
  CreateSmsTemplateDto,
  SmsTemplatesQueryDto,
  UpdateSmsTemplateDto,
} from './dto/misc-templates.dto';

const SMS_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.SCHOOL_ADMIN,
  UserRole.FINANCE,
] as const;

@ApiTags('SMS')
@ApiBearerAuth('supabase-jwt')
@Controller('sms/templates')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscSmsTemplatesController {
  constructor(private readonly service: MiscSmsTemplatesService) {}

  @Get()
  @Roles(...SMS_ROLES)
  @ApiOperation({ summary: 'List SMS templates for the tenant' })
  list(
    @Query() query: SmsTemplatesQueryDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.list(user.sub, query.category);
  }

  @Post()
  @Roles(...SMS_ROLES)
  @ApiOperation({ summary: 'Create an SMS template' })
  create(
    @Body() dto: CreateSmsTemplateDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.create(user.sub, dto);
  }

  @Patch(':id')
  @Roles(...SMS_ROLES)
  @ApiOperation({ summary: 'Update an SMS template' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSmsTemplateDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.update(user.sub, id, dto);
  }

  @Delete(':id')
  @Roles(...SMS_ROLES)
  @ApiOperation({ summary: 'Delete an SMS template' })
  @ApiParam({ name: 'id', format: 'uuid' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.remove(user.sub, id);
  }
}
