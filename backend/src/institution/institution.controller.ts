/**
 * InstitutionController — root controller for the institution module.
 *
 * All routes have been split by education level into sub-controllers:
 *   - InstitutionPrePrimaryController  (institution-pre-primary.controller.ts)
 *   - InstitutionPrimaryController     (institution-primary.controller.ts)
 *   - InstitutionJssController         (institution-jss.controller.ts)
 *   - InstitutionSecondaryController   (institution-secondary.controller.ts)
 *
 * This file is intentionally kept as a thin placeholder so the module
 * reference remains valid while all route logic lives in the sub-controllers.
 */
import { Controller, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionController {}
