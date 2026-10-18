import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { BulkImportJobService } from './bulk-import-job.service';
import {
  importScope,
  importTenant,
} from './bulk-import-request-context.helper';
import {
  BulkImportErrorsQueryDto,
  BulkImportJobParamsDto,
  BulkImportRequestDto,
  CreateBulkImportJobDto,
} from './dto/bulk-import.dto';
import {
  BulkImportErrorsResponseDto,
  BulkImportJobResponseDto,
  BulkImportOrganizationsResponseDto,
  BulkImportValidationResponseDto,
} from './dto/bulk-import-response.dto';

@ApiTags('Imports')
@ApiBearerAuth('supabase-jwt')
@Controller('import/bulk')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class BulkImportController {
  constructor(private readonly service: BulkImportJobService) {}

  @Get('organizations')
  @ApiOperation({ summary: 'List organizations authorized for bulk import' })
  @ApiOkResponse({ type: BulkImportOrganizationsResponseDto })
  organizations(@Req() req: RoleScopedRequest) {
    return this.service.organizations(importTenant(req), importScope(req));
  }

  @Post('validate')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Validate and normalize a bulk import without effects',
  })
  @ApiOkResponse({ type: BulkImportValidationResponseDto })
  validate(@Body() dto: BulkImportRequestDto, @Req() req: RoleScopedRequest) {
    return this.service.validate(
      dto,
      importTenant(req),
      req.user.sub,
      importScope(req),
    );
  }

  @Post('jobs')
  @HttpCode(202)
  @ApiOperation({ summary: 'Persist a durable bulk-import job' })
  @ApiAcceptedResponse({
    description: 'Durable job accepted or replayed',
    type: BulkImportJobResponseDto,
  })
  create(@Body() dto: CreateBulkImportJobDto, @Req() req: RoleScopedRequest) {
    return this.service.create(
      dto,
      importTenant(req),
      req.user.sub,
      importScope(req),
    );
  }

  @Get('jobs/:jobId')
  @ApiOperation({ summary: 'Read owned bulk-import progress' })
  @ApiOkResponse({ type: BulkImportJobResponseDto })
  get(@Param() params: BulkImportJobParamsDto, @Req() req: RoleScopedRequest) {
    return this.service.get(
      params.jobId,
      importTenant(req),
      req.user.sub,
      importScope(req),
    );
  }

  @Get('jobs/:jobId/errors')
  @ApiOperation({ summary: 'Read paginated row failures for an owned import' })
  @ApiOkResponse({ type: BulkImportErrorsResponseDto })
  errors(
    @Param() params: BulkImportJobParamsDto,
    @Query() query: BulkImportErrorsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.errors(
      params.jobId,
      importTenant(req),
      req.user.sub,
      importScope(req),
      query.page,
      query.limit,
    );
  }

  @Post('jobs/:jobId/cancel')
  @ApiOperation({ summary: 'Request cancellation before the next row' })
  @ApiCreatedResponse({ type: BulkImportJobResponseDto })
  cancel(
    @Param() params: BulkImportJobParamsDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.cancel(
      params.jobId,
      importTenant(req),
      req.user.sub,
      importScope(req),
    );
  }

  @Post('jobs/:jobId/retry')
  @ApiOperation({
    summary: 'Resume a failed or reconciliation-required import',
  })
  @ApiCreatedResponse({ type: BulkImportJobResponseDto })
  retry(
    @Param() params: BulkImportJobParamsDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.retry(
      params.jobId,
      importTenant(req),
      req.user.sub,
      importScope(req),
    );
  }
}
