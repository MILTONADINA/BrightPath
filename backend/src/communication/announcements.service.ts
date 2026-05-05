import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class AnnouncementsService {
  constructor(private prisma: PrismaService) {}

  async create(data: Prisma.announcementsUncheckedCreateInput, userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User not found or no tenant assigned');

    return this.prisma.announcements.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
        author_id: userId,
      },
    });
  }

  async findAll(userId: string, page = 1, limit = 25, targetAudience?: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User not found or no tenant assigned');

    const where: Prisma.announcementsWhereInput = {
      tenant_id: user.tenant_id,
      ...(targetAudience ? { target_audience: targetAudience } : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.announcements.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { created_at: 'desc' },
        include: {
          users: { select: { first_name: true, last_name: true } },
        },
      }),
      this.prisma.announcements.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        hasMore: page * limit < total,
      },
    };
  }

  async findOne(id: string, tenantId: string) {
    const announcement = await this.prisma.announcements.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!announcement) throw new NotFoundException('Announcement not found');
    return announcement;
  }

  async update(
    id: string,
    data: Prisma.announcementsUpdateInput,
    tenantId: string,
  ) {
    await this.findOne(id, tenantId);
    return this.prisma.announcements.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return this.prisma.announcements.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
