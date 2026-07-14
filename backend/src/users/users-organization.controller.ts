import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UsersOrganizationService } from './users-organization.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';

/** Self-scoped organization context for the current user. */
@ApiTags('Users')
@ApiBearerAuth('supabase-jwt')
@Controller('users')
@UseGuards(SupabaseGuard, RolesGuard)
export class UsersOrganizationController {
  constructor(private readonly service: UsersOrganizationService) {}

  @Get('me/organization')
  @SkipRoles() // Purely self-scoped (JWT sub) — any authenticated role reads their own org id
  @ApiOperation({ summary: "Get the current user's organization id" })
  @ApiResponse({ status: 200, description: 'Organization id returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  myOrganization(@Req() req: AuthenticatedRequest) {
    return this.service.myOrganizationId(req.user.sub);
  }
}
