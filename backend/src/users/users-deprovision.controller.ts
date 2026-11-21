import {
  Controller,
  Delete,
  UseGuards,
  ParseUUIDPipe,
  Param,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { UsersAdminPrincipal } from './users-admin.roles';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * User deprovisioning: DELETE /users/:id deletes the user's user_roles rows in
 * this tenant (and, for a school-scoped actor, in their schools), ends this
 * tenant's sessions and clears the profile's tenant context. It does NOT change
 * global identity state (profile status, auth ban): that decision needs a
 * cross-tenant read whose answer a tenant ADMIN must not receive
 * (INV-TENANCY-001). It is a sensitive authorization mutation, so it carries
 * the same RecentReauthGuard step-up as the sibling PUT /user-roles routes
 * (INV-SEC-011). Kept apart from UsersAdminController so
 * that controller stays under the controller size cap; the route is unchanged.
 */
@ApiTags('Users')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('users')
@UseGuards(SupabaseGuard, RolesGuard)
export class UsersDeprovisionController {
  constructor(private readonly usersService: UsersService) {}

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @UseGuards(RecentReauthGuard)
  // operationId is the published contract identity the generated clients use.
  // Pinned to its pre-extraction value so moving this handler changes no client.
  @ApiOperation({
    summary: 'Delete a user by ID',
    operationId: 'UsersAdminController_remove',
  })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'User deleted' })
  @ApiResponse({ status: 403, description: 'Forbidden — insufficient role' })
  remove(
    @CurrentUser() user: UsersAdminPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req?: RoleScopedRequest,
  ) {
    return this.usersService.remove(
      requireTenantId(user.tenant_id),
      id,
      user.sub,
      req?.organizationScope,
    );
  }
}
