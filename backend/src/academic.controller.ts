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
import { Prisma } from '@prisma/client';
import { AcademicYearsService } from './academic/academic-years.service';
import { TermsService } from './academic/terms.service';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import {
  CreateAcademicYearDto,
  UpdateAcademicYearDto,
  CreateTermDto,
  UpdateTermDto,
} from './academic/dto/academic.dto';

@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@Controller('academic')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicController {
  constructor(
    private readonly yearsService: AcademicYearsService,
    private readonly termsService: TermsService,
  ) {}

  // Academic Years
  @Post('years')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new academic year' })
  @ApiResponse({ status: 201, description: 'Academic year created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createYear(@Body() data: CreateAcademicYearDto) {
    return this.yearsService.create(data as unknown as Prisma.academic_yearsUncheckedCreateInput);
  }

  @Get('years')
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
  @ApiOperation({ summary: 'List all academic years for the current tenant' })
  @ApiResponse({ status: 200, description: 'List of academic years' })
  findAllYears(@Request() req: Express.Request) {
    return this.yearsService.findAll(req.user!.sub);
  }

  @Get('years/:id')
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
  @ApiOperation({ summary: 'Get a single academic year by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Academic year details' })
  @ApiResponse({ status: 404, description: 'Academic year not found' })
  findOneYear(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.yearsService.findOne(id, req.user!.tenant_id || '');
  }

  @Patch('years/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update an academic year' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Academic year updated' })
  @ApiResponse({ status: 404, description: 'Academic year not found' })
  updateYear(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAcademicYearDto,
    @Request() req: Express.Request,
  ) {
    return this.yearsService.update(id, req.user!.tenant_id || '', data as unknown as Prisma.academic_yearsUpdateInput);
  }

  @Delete('years/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an academic year' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Academic year deleted' })
  removeYear(@Param('id', ParseUUIDPipe) id: string, @Request() req: Express.Request) {
    return this.yearsService.remove(id, req.user!.tenant_id || '');
  }

  // Terms
  @Post('terms')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new term' })
  @ApiResponse({ status: 201, description: 'Term created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createTerm(@Body() data: CreateTermDto) {
    return this.termsService.create(data as unknown as Prisma.termsUncheckedCreateInput);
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
  @ApiOperation({ summary: 'List all terms, optionally filtered by academic year' })
  @ApiQuery({ name: 'academic_year_id', required: false, description: 'Filter by academic year ID' })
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
    @Request() req: Express.Request,
  ) {
    return this.termsService.update(id, req.user!.tenant_id || '', data as unknown as Prisma.termsUpdateInput);
  }

  @Delete('terms/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a term' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Term deleted' })
  removeTerm(@Param('id', ParseUUIDPipe) id: string, @Request() req: Express.Request) {
    return this.termsService.remove(id, req.user!.tenant_id || '');
  }
}
