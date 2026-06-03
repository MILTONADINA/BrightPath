import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  UseGuards,
  Req,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UniversityService } from './university.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Request } from 'express';
import { CreateFacultyDto, UpdateFacultyDto } from './dto/faculty.dto';

const BROAD_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.DEAN,
  UserRole.ASSOCIATE_DEAN,
  UserRole.REGISTRAR,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.LECTURER,
] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityFacultyController {
  constructor(private readonly universityService: UniversityService) {}

  @Get('faculties')
  @Roles(...BROAD_ROLES)
  @ApiOperation({ summary: 'List all faculties' })
  @ApiResponse({ status: 200, description: 'Faculties returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFaculties(@Req() req: Request) {
    return this.universityService.getFaculties(req.user?.tenant_id ?? '');
  }

  @Get('faculties/:id')
  @Roles(...BROAD_ROLES)
  @ApiOperation({ summary: 'Get a faculty by ID' })
  @ApiResponse({ status: 200, description: 'Faculty returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Faculty not found' })
  async getFacultyById(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.universityService.getFacultyById(req.user?.tenant_id ?? '', id);
  }

  @Post('faculties')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new faculty' })
  @ApiResponse({ status: 201, description: 'Faculty created successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  async createFaculty(@Req() req: Request, @Body() data: CreateFacultyDto) {
    return this.universityService.createFaculty(
      req.user?.tenant_id ?? '',
      data,
    );
  }

  @Patch('faculties/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a faculty' })
  @ApiResponse({ status: 200, description: 'Faculty updated successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Faculty not found' })
  async updateFaculty(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateFacultyDto,
  ) {
    return this.universityService.updateFaculty(
      req.user?.tenant_id ?? '',
      id,
      data,
    );
  }

  @Delete('faculties/:id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a faculty' })
  @ApiResponse({ status: 200, description: 'Faculty deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Faculty not found' })
  async deleteFaculty(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.universityService.deleteFaculty(req.user?.tenant_id ?? '', id);
  }

  @Get('faculties-simple')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.ASSOCIATE_DEAN,
    UserRole.REGISTRAR,
    UserRole.DEPARTMENT_CHAIR,
  )
  @ApiOperation({ summary: 'Get simplified faculty list' })
  @ApiResponse({
    status: 200,
    description: 'Simple faculty list returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFacultiesSimple(@Req() req: Request) {
    return this.universityService.getFacultiesSimple(req.user?.tenant_id ?? '');
  }

  @Get('potential-deans')
  @Roles(UserRole.ADMIN, UserRole.VICE_CHANCELLOR)
  @ApiOperation({ summary: 'Get potential dean candidates' })
  @ApiResponse({
    status: 200,
    description: 'Potential deans returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getPotentialDeans(@Req() req: Request) {
    return this.universityService.getPotentialDeans(req.user?.tenant_id ?? '');
  }
}
