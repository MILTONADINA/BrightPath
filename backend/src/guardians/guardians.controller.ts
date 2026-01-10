import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { GuardiansService } from './guardians.service';
import { CreateGuardianDto } from './dto/create-guardian.dto';
import { UpdateGuardianDto } from './dto/update-guardian.dto';
import { LinkGuardianToStudentDto } from './dto/link-guardian.dto';
import { SupabaseGuard } from '../auth/supabase.guard';

@Controller('guardians')
@UseGuards(SupabaseGuard)
export class GuardiansController {
  constructor(private readonly guardiansService: GuardiansService) {}

  @Post()
  create(@Body() createGuardianDto: CreateGuardianDto, @Req() req: Request) {
    // Ensure tenant_id matches authenticated user's tenant
    const tenantId = req.user?.tenant_id;
    if (tenantId) createGuardianDto.tenant_id = tenantId;
    return this.guardiansService.create(createGuardianDto);
  }

  @Get()
  findAll(
    @Query('organizationId') organizationId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.findAll(tenantId, organizationId);
  }

  @Get('student/:studentId')
  findByStudent(@Param('studentId') studentId: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.findByStudentId(studentId, tenantId);
  }

  @Get('phone/:phone')
  findByPhone(@Param('phone') phone: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.findByPhone(phone, tenantId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.findOne(id, tenantId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateGuardianDto: UpdateGuardianDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.update(id, tenantId, updateGuardianDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.remove(id, tenantId);
  }

  @Post('link')
  linkToStudent(
    @Body() linkDto: LinkGuardianToStudentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id;
    if (tenantId) linkDto.tenant_id = tenantId;
    return this.guardiansService.linkToStudent(linkDto);
  }

  @Delete('link/:studentId/:guardianId')
  unlinkFromStudent(
    @Param('studentId') studentId: string,
    @Param('guardianId') guardianId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.unlinkFromStudent(
      studentId,
      guardianId,
      tenantId,
    );
  }

  @Patch('link/:linkId')
  updateLink(
    @Param('linkId') linkId: string,
    @Body() updateData: Partial<LinkGuardianToStudentDto>,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.updateStudentGuardianLink(
      linkId,
      tenantId,
      updateData,
    );
  }
}
