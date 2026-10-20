import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { GuardianImportService } from './guardian-import.service';
import { ImportGuardianLinkDto } from './dto/import-guardian-link.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Guardians')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('guardians')
@UseGuards(SupabaseGuard, RolesGuard)
export class GuardianImportController {
  constructor(private readonly service: GuardianImportService) {}

  @Post('import-link')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Provision or reuse a parent identity and atomically link a child',
  })
  @ApiResponse({ status: 201, description: 'Guardian relationship committed' })
  importLink(@Body() dto: ImportGuardianLinkDto, @Req() req: Request) {
    return this.service.importLink(
      dto,
      requireActorId(req.user?.sub),
      requireTenantId(req.user?.tenant_id),
      String(
        req.headers?.['idempotency-key'] ??
          req.headers?.['x-idempotency-key'] ??
          '',
      ),
    );
  }
}
