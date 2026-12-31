import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  AlumniOecFlagGate,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import { principalId } from './alumni-onboarding-events-contribution.helper';

export class AlumniOwnRegistrationsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class AlumniOwnRegistrationDto {
  @ApiProperty() participant_id!: string;
  @ApiProperty() event_id!: string;
  @ApiProperty() event_name!: string;
  @ApiProperty({ description: 'ISO calendar date' }) event_date!: string;
}

export class AlumniOwnRegistrationsDto {
  @ApiProperty({ type: [AlumniOwnRegistrationDto] })
  data!: AlumniOwnRegistrationDto[];
}

/**
 * J176. The signed-in graduate's own event registrations in one school, so the
 * feedback grant screen needs no typed id. The authority is the identity
 * binding; a person with no binding gets an empty list. Newest 100 only.
 */
@ApiTags('Alumni event operations')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni/me/event-registrations')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.eventops.enabled')
export class AlumniOwnRegistrationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @SkipRoles()
  @ApiOperation({ summary: 'My own alumni event registrations' })
  @ProjectedResponse(AlumniOwnRegistrationsDto)
  async list(
    @Req() req: RoleScopedRequest,
    @Query() query: AlumniOwnRegistrationsQueryDto,
  ): Promise<AlumniOwnRegistrationsDto> {
    const school = {
      tenant_id: requireTenantId(req.user?.tenant_id),
      organization_id: query.organization_id,
    };
    const binding = await this.prisma.alumni_identity_bindings.findFirst({
      where: { ...school, principal_id: principalId(req) },
      select: { student_id: true },
    });
    if (!binding) return { data: [] };
    const rows = await this.prisma.alumni_event_registrations.findMany({
      where: {
        tenant_id: school.tenant_id,
        alumni_events: { is: school },
        alumni: {
          is: {
            ...school,
            student_id: binding.student_id,
            students: { is: school },
          },
        },
      },
      select: {
        id: true,
        event_id: true,
        alumni_events: { select: { event_name: true, event_date: true } },
      },
      orderBy: { registration_date: 'desc' },
      take: 100,
    });
    return {
      data: rows.map((row) => ({
        participant_id: row.id,
        event_id: row.event_id,
        event_name: row.alumni_events.event_name,
        event_date: row.alumni_events.event_date.toISOString().slice(0, 10),
      })),
    };
  }
}
