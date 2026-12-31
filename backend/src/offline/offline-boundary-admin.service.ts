import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  OfflineBoundaryCreateDto,
  OfflineBoundaryListQueryDto,
} from './dto/offline-boundary-admin.dto';

const CONFLICT = {
  code: 'OFFLINE.BOUNDARY.CONFLICT',
  message: 'The boundary version already exists or has already ended',
};

/**
 * Feature 27 control-plane writer (no tenant data). The compiled release
 * profile still bounds every row, so a row never admits a journey by itself.
 */
@Injectable()
export class OfflineBoundaryAdminService {
  private readonly logger = new Logger('offline.boundary.admin');

  constructor(private readonly prisma: PrismaService) {}

  async create(actorId: string, dto: OfflineBoundaryCreateDto) {
    const from = new Date(dto.effective_from);
    const to = dto.effective_to ? new Date(dto.effective_to) : null;
    if (to && to <= from) {
      throw new BadRequestException(
        'effective_to must be after effective_from',
      );
    }
    try {
      const row = await this.prisma.surface_offline_boundary.create({
        data: { ...dto, effective_from: from, effective_to: to },
      });
      this.logger.log(`created id=${row.id} actor=${actorId}`);
      return row;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(CONFLICT);
      }
      throw error;
    }
  }

  async list(query: OfflineBoundaryListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.surface_offline_boundary.findMany({
      where: query.cursor ? { id: { gt: query.cursor } } : {},
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const items = rows.slice(0, limit);
    return {
      items,
      next_cursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  /** Ends an open row once; a changed rule is a new row. */
  async end(actorId: string, id: string, effectiveTo: string) {
    const to = new Date(effectiveTo);
    const row = await this.prisma.surface_offline_boundary.findUnique({
      where: { id },
    });
    if (!row) throw new NotFoundException('Record not found');
    if (to <= row.effective_from) {
      throw new BadRequestException(
        'effective_to must be after effective_from',
      );
    }
    const changed = await this.prisma.surface_offline_boundary.updateMany({
      where: { id, effective_to: null },
      data: { effective_to: to },
    });
    if (changed.count === 0) throw new ConflictException(CONFLICT);
    this.logger.log(`ended id=${id} actor=${actorId}`);
    return { ...row, effective_to: to };
  }
}
