import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationTranslationsWriteService } from './organization-translations-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { CreateTranslationDto } from './dto/create-translation.dto';
import { UpdateTranslationDto } from './dto/update-translation.dto';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';

const WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.OWNER,
  UserRole.PRINCIPAL,
] as const;

/**
 * i18n translation-override writes for the caller tenant. Reads live on the
 * OrganizationDetailController (@Get('translations')). tenant_id is always
 * derived from the JWT, never the client.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard, OrganizationTenantRootGuard)
export class OrganizationTranslationsController {
  constructor(private readonly service: OrganizationTranslationsWriteService) {}

  @Post('translations')
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Create an i18n translation override' })
  @ApiResponse({ status: 201, description: 'Translation created' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTranslationDto) {
    return this.service.create(user.sub, dto, user.tenant_id);
  }

  @Patch('translations/:id')
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Update an i18n translation override' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Translation updated' })
  @ApiResponse({ status: 404, description: 'Translation not found' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTranslationDto,
  ) {
    return this.service.update(user.sub, id, dto, user.tenant_id);
  }
}
