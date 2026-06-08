import {
  Controller,
  Get,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { StaffByUserService } from './staff-by-user.service';

/**
 * Resolves the staff record for an auth user id. Registered before
 * StaffController so its static `by-user/:userId` route is matched ahead of
 * StaffController's `@Get(':id')` catch-all.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class StaffByUserController {
  constructor(private readonly staffByUser: StaffByUserService) {}

  @Get('by-user/:userId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.OWNER,
    UserRole.TEACHER,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Get the staff record for an auth user id' })
  @ApiResponse({ status: 200, description: 'Staff record or null' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findByUserId(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: Request & { user?: { sub: string; tenant_id?: string } },
  ) {
    return this.staffByUser.findByUserId(userId, req.user?.tenant_id ?? '');
  }
}
