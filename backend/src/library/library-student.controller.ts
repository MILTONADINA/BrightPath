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
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * Library Student Self-Service Controller
 *
 * Per-student borrowing reads for the native app / student portal "Borrowed
 * Books" tab. The general `GET /library/borrowings` list is staff-only
 * (ADMIN/LIBRARIAN/TEACHER), so a student could never load their own
 * transactions through it. This route adds the missing self-service read,
 * gated by ParentChildGuard: a STUDENT may only read their OWN borrowings
 * (students.id == :studentId && profile_id == sub), a PARENT only a linked
 * child's, and staff any in-tenant student — mirroring grades/student/:id.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library')
@UseGuards(SupabaseGuard, RolesGuard)
export class LibraryStudentController {
  constructor(private readonly libraryService: LibraryService) {}

  @Get('borrowings/student/:studentId')
  @Roles(
    UserRole.ADMIN,
    UserRole.LIBRARIAN,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'List borrowing records for a specific student' })
  @ApiResponse({
    status: 200,
    description: 'Borrowing records for the student',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  findStudentBorrowings(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.libraryService.findStudentBorrowings(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      studentId,
      req.authorizedRoleRows ?? [],
    );
  }
}
