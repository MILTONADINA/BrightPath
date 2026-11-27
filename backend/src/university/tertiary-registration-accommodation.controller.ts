import { Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DomainException, ErrorCode } from '../common/errors';

/**
 * Feature 88 FR-004: accommodation records are special-category data. No
 * record, list or capability is admitted in this build. Every handler denies
 * before a read or a write (RELEASE.OPERATION.DISABLED).
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryRegistrationAccommodationController {
  @Post('registrations/accommodations')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Record a registration accommodation (disabled; FR-004)',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED: accommodation records are not admitted (feature 88 FR-004)',
  })
  record(): never {
    return this.disabled();
  }

  @Get('registrations/accommodations')
  @ApiOperation({
    summary: 'List registration accommodations (disabled; FR-004)',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED: accommodation records are not admitted (feature 88 FR-004)',
  })
  list(): never {
    return this.disabled();
  }

  private disabled(): never {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available.',
      { retryable: false },
    );
  }
}
