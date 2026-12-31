import { Controller, Get, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import { SecuritySchoolList } from './dto/security-schools.dto';
import { securitySchools } from './security-grant-school.helper';

/** Feature 33 AC-SCHOOL-LIST: the schools the caller may act for. */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/my-schools')
@UseGuards(SupabaseGuard)
export class SecuritySchoolsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Schools the caller holds security authority at' })
  @ProjectedResponse(SecuritySchoolList)
  @ApiResponse({ status: 403, description: 'Support session or no tenant' })
  async list(@Request() req: ExpressRequest): Promise<SecuritySchoolList> {
    const { sub, tenant_id: tenantId } = req.user ?? {};
    if (!sub || !tenantId || isImpersonatedRequest(req)) {
      throw new DomainException(
        ErrorCode.SECURITY_SCHOOL_SCOPE_REQUIRED,
        'A leaf-school scope is required for security operations',
      );
    }
    const ids = await securitySchools(this.prisma, tenantId, sub);
    const schools = await this.prisma.organizations.findMany({
      where: { id: { in: ids }, tenant_id: tenantId },
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
      take: 200,
    });
    return {
      data: schools.map((school) => ({
        id: school.id,
        label:
          school.name?.trim() || `Name not recorded (${school.id.slice(0, 8)})`,
      })),
    };
  }
}
