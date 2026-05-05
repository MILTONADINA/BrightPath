import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { TvetService } from './tvet.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateAttachmentDto,
  UpdateAttachmentDto,
  AttachmentsQueryDto,
  CompleteAttachmentDto,
  GradeAttachmentDto,
} from './dto/tvet.dto';

/**
 * TVET Attachments Controller
 * Handles industry attachments.
 */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetAttachmentsController {
  constructor(private readonly tvetService: TvetService) {}

  @Post('attachments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create an industry attachment placement' })
  createAttachment(@Body() dto: CreateAttachmentDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.tvetService.createAttachment({
      ...dto,
      tenant_id: tenantId,
    } as unknown as Prisma.industry_attachmentsUncheckedCreateInput);
  }

  @Get('attachments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List industry attachments' })
  findAttachments(@Req() req: Request, @Query() query: AttachmentsQueryDto) {
    return this.tvetService.findAttachments(req.user?.tenant_id ?? '', {
      ...query,
      upcoming: query.upcoming === 'true',
      ongoing: query.ongoing === 'true',
    });
  }

  @Get('attachments/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get attachment by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findAttachment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.findAttachmentById(id, req.user?.tenant_id ?? '');
  }

  @Patch('attachments/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an attachment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAttachmentDto,
    @Req() req: Request,
  ) {
    return this.tvetService.updateAttachment(
      id,
      req.user?.tenant_id ?? '',
      dto as unknown as Prisma.industry_attachmentsUncheckedUpdateInput,
    );
  }

  @Post('attachments/:id/approve')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Approve an attachment placement' })
  @ApiParam({ name: 'id', format: 'uuid' })
  approveAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.tvetService.approveAttachment(
      id,
      req.user?.tenant_id ?? '',
      req.user?.sub ?? '',
    );
  }

  @Post('attachments/:id/start')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Mark an attachment as started' })
  @ApiParam({ name: 'id', format: 'uuid' })
  startAttachment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.startAttachment(id, req.user?.tenant_id ?? '');
  }

  @Post('attachments/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Complete an attachment with evaluation score' })
  @ApiParam({ name: 'id', format: 'uuid' })
  completeAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteAttachmentDto,
    @Req() req: Request,
  ) {
    return this.tvetService.completeAttachment(
      id,
      req.user?.tenant_id ?? '',
      dto.evaluationScore,
    );
  }

  @Post('attachments/:id/grade')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({
    summary: 'Grade an attachment with supervisor and assessor scores',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  gradeAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GradeAttachmentDto,
    @Req() req: Request,
  ) {
    return this.tvetService.gradeAttachment(id, req.user?.tenant_id ?? '', dto);
  }
}
