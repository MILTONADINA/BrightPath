import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateErrorLogDto } from './dto/misc-security.dto';

/** Captured frontend/backend errors (security_error_logs). Tenant from caller. */
@Injectable()
export class MiscErrorLogsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  async list(userId: string, limit = 100) {
    const tenantId = await this.resolveTenant(userId);
    const take = Math.min(Math.max(limit, 1), 500);
    return this.prisma.security_error_logs.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take,
    });
  }

  async create(userId: string, dto: CreateErrorLogDto) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.security_error_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        error_type: dto.error_type,
        severity: dto.severity,
        message: dto.message,
        stack_trace: dto.stack_trace ?? null,
        context: (dto.context ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  async resolve(userId: string, errorId: string) {
    const tenantId = await this.resolveTenant(userId);
    const existing = await this.prisma.security_error_logs.findFirst({
      where: { id: errorId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Error log not found');
    }
    return this.prisma.security_error_logs.update({
      where: { id: errorId },
      data: {
        resolved: true,
        resolved_at: new Date(),
        resolved_by: userId,
      },
    });
  }
}
