import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  Request,
  ParseIntPipe,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiQuery,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { TermsService } from './academic/terms.service';
import { ApiTermsPageOk } from './academic/academic-terms-list-api.decorator';
import { requireActorId } from './common/require-actor-id';
import { requireTenantId } from './common/require-tenant-id';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import { CreateTermDto, UpdateTermDto } from './academic/dto/academic.dto';
import { assertTenantWideOrganizationScope } from './common/organization-scope.helper';

@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicTermsController {
  constructor(private readonly termsService: TermsService) {}

  // Terms
  @Post('terms')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new term' })
  @ApiResponse({ status: 201, description: 'Term created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createTerm(@Body() data: CreateTermDto, @Request() req: RoleScopedRequest) {
    assertTenantWideOrganizationScope(req.organizationScope);
    // tenant_id is the caller's JWT tenant — never a body-supplied value.
    return this.termsService.create({
      ...data,
      tenant_id: requireTenantId(req.user?.tenant_id),
    });
  }

  @Get('terms')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({
    summary: 'List all terms, optionally filtered by academic year',
  })
  @ApiQuery({
    name: 'academic_year_id',
    required: false,
    description: 'Filter by academic year ID',
  })
  @ApiTermsPageOk()
  findAllTerms(
    @Request() req: Express.Request,
    @Query('academic_year_id') academicYearId?: string,
    // Individual params: the global forbidNonWhitelisted pipe would 400 extra keys.
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('after') after?: string,
  ) {
    return this.termsService.findAll(
      requireActorId(req.user?.sub),
      academicYearId,
      { limit, after },
    );
  }

  @Get('terms/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single term by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Term details' })
  @ApiResponse({ status: 404, description: 'Term not found' })
  findOneTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.termsService.findOne(id, requireTenantId(req.user?.tenant_id));
  }

  @Patch('terms/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a term' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Term updated' })
  @ApiResponse({ status: 404, description: 'Term not found' })
  updateTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateTermDto,
    @Request() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    return this.termsService.update(
      id,
      requireTenantId(req.user?.tenant_id),
      data,
    );
  }

  @Delete('terms/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a term' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Term deleted' })
  removeTerm(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    return this.termsService.remove(id, requireTenantId(req.user?.tenant_id));
  }
}
