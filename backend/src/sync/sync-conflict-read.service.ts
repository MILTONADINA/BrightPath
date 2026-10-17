import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';

export type ConflictReadableTable = 'attendance_records' | 'grades';

@Injectable()
export class SyncConflictReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: SyncDeleteAuthzService,
  ) {}

  async read(
    table: string,
    id: string,
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    if (table !== 'attendance_records' && table !== 'grades') {
      throw new BadRequestException(
        `Conflict reads are not supported for '${table}'`,
      );
    }
    await this.authz.assertCanDelete(table, id, tenantId, userId, roles);
    const row =
      table === 'attendance_records'
        ? await this.prisma.attendance_records.findFirst({
            where: { id, tenant_id: tenantId },
            include: {
              attendance_entries: {
                select: {
                  student_id: true,
                  status: true,
                  notes: true,
                  updated_at: true,
                },
              },
            },
          })
        : await this.prisma.grades.findFirst({
            where: { id, tenant_id: tenantId },
          });
    if (!row) throw new NotFoundException('Record not found');
    return row;
  }
}
