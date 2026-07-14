import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ImportDedupService } from './import-dedup.service';
import {
  DedupGuardianDto,
  DedupStaffDto,
  DedupStudentDto,
} from './dto/import-dedup.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const IMPORT_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

/** Deterministic deduplication endpoints for the bulk-import flow. */
@ApiTags('Imports')
@ApiBearerAuth('supabase-jwt')
@Controller('import')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...IMPORT_ROLES)
export class ImportDedupController {
  constructor(private readonly service: ImportDedupService) {}

  @Post('dedup/staff')
  @ApiOperation({ summary: 'Detect a duplicate staff member by email' })
  dedupStaff(@Body() dto: DedupStaffDto, @Req() req: AuthenticatedRequest) {
    return this.service.dedupStaff(req.user.sub, dto);
  }

  @Post('dedup/student')
  @ApiOperation({
    summary: 'Detect a duplicate student by admission number / name+DOB',
  })
  dedupStudent(@Body() dto: DedupStudentDto, @Req() req: AuthenticatedRequest) {
    return this.service.dedupStudent(req.user.sub, dto);
  }

  @Post('dedup/guardian')
  @ApiOperation({ summary: 'Detect a duplicate guardian by email or phone' })
  dedupGuardian(
    @Body() dto: DedupGuardianDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.dedupGuardian(req.user.sub, dto);
  }
}
