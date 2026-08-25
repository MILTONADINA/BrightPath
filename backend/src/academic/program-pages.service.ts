import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveProgramOrganization } from './program-organization-scope.helper';
import type { ProgramPagesQueryDto } from './dto/program-pages-query.dto';

const PROGRAM_READ_ROLES = [
  'admin',
  'principal',
  'teacher',
  'hod',
  'student',
  'owner',
] as const;

@Injectable()
export class ProgramPagesService {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(userId: string, query: ProgramPagesQueryDto) {
    if (
      query.organizationId &&
      query.schoolId &&
      query.organizationId !== query.schoolId
    ) {
      throw new BadRequestException(
        'organizationId and schoolId must identify the same organization',
      );
    }
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('Tenant context required');
    }
    const organizationId = await resolveProgramOrganization(
      this.prisma,
      profile.tenant_id,
      userId,
      query.organizationId ?? query.schoolId,
      PROGRAM_READ_ROLES,
    );
    const page = query.page ?? 1;
    const limit = query.limit ?? 100;
    const where = {
      tenant_id: profile.tenant_id,
      organization_id: organizationId,
    };
    const [data, total] = await Promise.all([
      this.prisma.programs.findMany({
        where,
        orderBy: [{ program_name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.programs.count({ where }),
    ]);
    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }
}
