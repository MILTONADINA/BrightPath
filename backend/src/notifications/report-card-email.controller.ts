import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  ReportCardEmailService,
  SendReportCardResult,
} from './report-card-email.service';
import { SendReportCardDto } from './dto/send-report-card.dto';

/**
 * Emails a rendered report-card PDF to a recipient. Tenant comes from the JWT
 * inside the service; only staff who can create notifications may send.
 */
@ApiTags('Notifications')
@ApiBearerAuth('supabase-jwt')
@Controller('notifications')
@UseGuards(SupabaseGuard, RolesGuard)
export class ReportCardEmailController {
  constructor(private readonly service: ReportCardEmailService) {}

  @Post('send-report-card')
  @HttpCode(HttpStatus.OK)
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
  )
  @ApiOperation({ summary: 'Render and email a student report card as PDF' })
  send(
    @Body() dto: SendReportCardDto,
    @Req() req: Request,
  ): Promise<SendReportCardResult> {
    return this.service.send(req.user?.sub ?? '', dto);
  }
}
