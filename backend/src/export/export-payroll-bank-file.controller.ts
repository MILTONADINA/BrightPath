import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseOperationDisabledGuard } from '../common/guards/release-operation-disabled.guard';
import { CreatePayrollBankFileDto } from './dto/create-payroll-bank-file.dto';

/**
 * FR-010 / OWNER-EXPORT-001 Option A: payroll and bank files are not in
 * FIRST_SCHOOL_PORTAL_V1 (no payroll work in this profile). The route exists
 * only so the disabled operation answers the registered refusal: the guard runs
 * first and refuses with RELEASE.OPERATION.DISABLED before auth, the DTO or any
 * payroll read. No bank file is generated and no payee is marked paid.
 */
@ApiTags('Export')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('export/payroll')
@UseGuards(ReleaseOperationDisabledGuard, SupabaseGuard)
export class ExportPayrollBankFileController {
  @Post('bank-files')
  @ApiOperation({
    summary: 'Request a payroll bank file (disabled in this release)',
  })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED',
  })
  requestBankFile(@Body() _body: CreatePayrollBankFileDto): never {
    throw new Error('unreachable: ReleaseOperationDisabledGuard refuses first');
  }
}
