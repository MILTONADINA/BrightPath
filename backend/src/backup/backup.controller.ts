import { Controller, Get, Post, Body, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BackupService } from './backup.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RestoreBackupDto } from './dto/restore-backup.dto';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Backup')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('backup')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class BackupController {
  constructor(private readonly backupService: BackupService) {}

  @Get('status')
  @ApiOperation({ summary: 'Get backup status for the tenant' })
  @ApiResponse({
    status: 200,
    description: 'Backup status with last backup time and estimated size',
  })
  getStatus(@Req() req: RoleScopedRequest) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.backupService.getStatus(tenantId);
  }

  @Post('export')
  @ApiOperation({ summary: 'Export all tenant data as JSON' })
  @ApiResponse({ status: 201, description: 'Exported tenant data' })
  exportData(@Req() req: RoleScopedRequest) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.backupService.exportData(tenantId);
  }

  @Post('restore')
  @ApiOperation({ summary: 'Restore tenant data from a JSON backup' })
  @ApiResponse({ status: 201, description: 'Data restored successfully' })
  @ApiResponse({ status: 400, description: 'Invalid backup format' })
  restoreData(@Body() dto: RestoreBackupDto, @Req() req: RoleScopedRequest) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.backupService.restoreData(tenantId, dto);
  }
}
