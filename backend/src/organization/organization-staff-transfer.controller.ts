import {
  Controller,
  Post,
  Body,
  UseGuards,
  BadRequestException,
  NotFoundException,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { OrganizationStaffTransferService } from './organization-staff-transfer.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { TransferStaffSchoolDto } from './dto/transfer-staff-school.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';

/**
 * feature-36 FR-017 (BP-STAFF-SCHOOL-TRANSFER-001). Kept out of the school
 * controllers so each stays under the 150-line limit. The caller must hold
 * authority in BOTH the current school and the destination sibling school.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationStaffTransferController {
  constructor(
    private readonly staffTransferService: OrganizationStaffTransferService,
  ) {}

  @Post('staff-transfers')
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.ORG_ADMIN)
  @ApiOperation({
    summary:
      'Transfer a staff member between sibling schools of the caller tenant (source and destination authority required)',
  })
  @ApiResponse({
    status: 201,
    description: 'Staff transfer recorded (or replayed)',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid body or missing tenant context',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Source or destination authority missing',
  })
  @ApiResponse({
    status: 404,
    description:
      'Staff member or destination school not found in the caller tenant',
  })
  @ApiResponse({
    status: 409,
    description:
      'STAFF.TRANSFER.DESTINATION_INVALID, STAFF.TRANSFER.BASE_CONFLICT or STAFF.TRANSFER.INTENT_CONFLICT',
  })
  async transferStaff(
    @CurrentUser() user: AuthUser,
    @Body() dto: TransferStaffSchoolDto,
    @Req() req: RoleScopedRequest,
  ) {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
    const transferred = await this.staffTransferService.transferStaff(
      user.tenant_id,
      {
        staffId: dto.staff_id,
        destinationOrganizationId: dto.destination_organization_id,
        expectedOrganizationId: dto.expected_organization_id,
        intentId: dto.intent_id,
        actorId: user.sub ?? null,
      },
      req.organizationScope,
    );
    if (!transferred) {
      throw new NotFoundException('Staff member not found');
    }
    return transferred;
  }
}
