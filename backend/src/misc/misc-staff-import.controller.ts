import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requestRoleScope } from '../common/request-identity';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { CurrentUser } from '../auth/current-user.decorator';
import { MiscStaffImportReadService } from './misc-staff-import-read.service';
import { MiscStaffImportWriteService } from './misc-staff-import-write.service';
import {
  StaffImportAssignHodDto,
  StaffImportCheckEmailDto,
  StaffImportCheckEmployeeNumberDto,
  StaffImportProfileDto,
  StaffImportStaffRecordDto,
} from './dto/misc-staff-import.dto';

type AuthUser = { sub: string; email?: string };
// RolesGuard stamps the school scope its role rows authorize (SEC-010).
type ScopedRequest = { organizationScope?: ActorOrganizationScope };

const IMPORT_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

@ApiTags('Imports')
@ApiBearerAuth('supabase-jwt')
@Controller('imports/staff')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...IMPORT_ROLES)
export class MiscStaffImportController {
  constructor(
    private readonly read: MiscStaffImportReadService,
    private readonly write: MiscStaffImportWriteService,
  ) {}

  @Get('context')
  @ApiOperation({ summary: 'Current user context for staff import' })
  getContext(@CurrentUser() user: AuthUser) {
    return this.read.getContext(user.sub, user.email ?? '');
  }

  @Get('departments')
  @ApiOperation({ summary: 'Departments for the import reference download' })
  getDepartments(@CurrentUser() user: AuthUser, @Req() req: ScopedRequest) {
    return this.read.getDepartments(user.sub, requestRoleScope(req));
  }

  @Get('classes')
  @ApiOperation({ summary: 'Classes for the import reference download' })
  getClasses(@CurrentUser() user: AuthUser, @Req() req: ScopedRequest) {
    return this.read.getClasses(user.sub, requestRoleScope(req));
  }

  @Get('imported-without-auth')
  @ApiOperation({
    summary: 'Imported staff who have not yet activated their auth account',
  })
  getImportedStaffWithoutAuth(
    @CurrentUser() user: AuthUser,
    @Req() req: ScopedRequest,
  ) {
    return this.read.getImportedStaffWithoutAuth(
      user.sub,
      requestRoleScope(req),
    );
  }

  @Get('check-email')
  @ApiOperation({ summary: 'Check for a duplicate profile email in tenant' })
  checkEmail(
    @Query() query: StaffImportCheckEmailDto,
    @CurrentUser() user: AuthUser,
    @Req() req: ScopedRequest,
  ) {
    return this.read.checkEmail(user.sub, requestRoleScope(req), query.email);
  }

  @Get('check-employee-number')
  @ApiOperation({ summary: 'Check for a duplicate staff number in tenant' })
  checkEmployeeNumber(
    @Query() query: StaffImportCheckEmployeeNumberDto,
    @CurrentUser() user: AuthUser,
    @Req() req: ScopedRequest,
  ) {
    return this.read.checkEmployeeNumber(
      user.sub,
      requestRoleScope(req),
      query.employeeNumber,
    );
  }

  @Post('profile')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Provision a staff profile for import' })
  createProfile(
    @Body() dto: StaffImportProfileDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.write.createProfile(user.sub, dto);
  }

  @Post('staff-record')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create the staff record for an import profile' })
  createStaffRecord(
    @Body() dto: StaffImportStaffRecordDto,
    @CurrentUser() user: AuthUser,
    @Req() req: ScopedRequest,
  ) {
    return this.write.createStaffRecord(user.sub, requestRoleScope(req), dto);
  }

  @Post('assign-hod')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Assign a HOD to a named department' })
  assignHod(
    @Body() dto: StaffImportAssignHodDto,
    @CurrentUser() user: AuthUser,
    @Req() req: ScopedRequest,
  ) {
    return this.write.assignHod(user.sub, requestRoleScope(req), dto);
  }
}
