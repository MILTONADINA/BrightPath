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
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { TermsService } from './academic/terms.service';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import { CreateTermDto, UpdateTermDto } from './academic/dto/academic.dto';
import { assertTenantWideOrganizationScope } from './common/organization-scope.helper';

@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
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
      tenant_id: req.user.tenant_id || '',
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
  @ApiResponse({ status: 200, description: 'List of terms' })
  findAllTerms(
    @Request() req: Express.Request,
    @Query('academic_year_id') academicYearId?: string,
  ) {
    return this.termsService.findAll(req.user!.sub, academicYearId);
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
    return this.termsService.findOne(id, req.user!.tenant_id || '');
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
    return this.termsService.update(id, req.user.tenant_id || '', data);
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
    return this.termsService.remove(id, req.user.tenant_id || '');
  }
}
