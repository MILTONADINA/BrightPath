import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LibraryCopyLoansService } from './library-copy-loans.service';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { RequireLibraryCapability } from './library-capability.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CommitCopyLoanDto } from './dto/library-loan.dto';
import { LIBRARY_CAPABILITIES } from '../common/capabilities/library.capabilities';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { LibraryCopyLoanView } from './dto/library-write-response.dto';

/**
 * FR-017 / BP-LIBRARY-LOAN-001. The copy-bound loan route sits behind the library
 * release gate (FR-005) like every library route, so it answers 404 until a
 * release profile enables the row.
 */
@ApiTags('Library')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('library/loans')
@UseGuards(...LIBRARY_ROUTE_GUARDS)
@ApiExtension('x-library-capabilities', [...LIBRARY_CAPABILITIES])
export class LibraryCopyLoansController {
  constructor(private readonly loans: LibraryCopyLoansService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  @RequireLibraryCapability('library.loan.commit')
  @ApiOperation({
    summary: 'Commit a loan that binds one physical copy and one borrower',
  })
  @ApiResponse({
    status: 201,
    type: LibraryCopyLoanView,
    description: 'Loan committed',
  })
  @ApiResponse({
    status: 409,
    description: 'Copy custody changed, copy already on loan, or intent reused',
  })
  commitCopyLoan(@Body() data: CommitCopyLoanDto, @Req() req: Request) {
    return this.loans.commitCopyLoan(
      data,
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
