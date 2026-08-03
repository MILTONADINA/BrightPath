import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TrackDeliveryDto, UpdateBroadcastDto } from './dto/comm-delivery.dto';

type RecipientRow = Prisma.communication_recipientsGetPayload<
  Record<string, never>
>;

/**
 * Delivery tracking (backed by communication_recipients — the per-message
 * delivery/read state) plus broadcast counter updates (broadcast_logs). All
 * tenant-scoped on top of RLS.
 */
@Injectable()
export class CommunicationDeliveryService {
  constructor(private readonly prisma: PrismaService) {}

  private static toStatus(messageId: string, row: RecipientRow | null) {
    return {
      id: row?.id ?? null,
      messageId,
      channel: row?.recipient_type ?? 'email',
      status: row?.delivery_status ?? 'pending',
      deliveredAt: row?.delivered_at?.toISOString() ?? null,
      readAt: row?.read_at?.toISOString() ?? null,
      errorMessage: null,
    };
  }

  async getDeliveryStatus(tenantId: string, messageId: string) {
    const row = await this.prisma.communication_recipients.findFirst({
      where: { tenant_id: tenantId, communication_id: messageId },
      orderBy: { updated_at: 'desc' },
    });
    return CommunicationDeliveryService.toStatus(messageId, row);
  }

  /** Parse an ISO timestamp, rejecting malformed input with a clean 400. */
  private static parseTimestamp(value: string | undefined, field: string) {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException(`Invalid ${field}`);
    }
    return d;
  }

  async track(tenantId: string, dto: TrackDeliveryDto) {
    const deliveredAt = CommunicationDeliveryService.parseTimestamp(
      dto.deliveredAt,
      'deliveredAt',
    );
    const readAt = CommunicationDeliveryService.parseTimestamp(
      dto.readAt,
      'readAt',
    );
    const communication = await this.prisma.communications.findFirst({
      where: { id: dto.messageId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!communication) throw new NotFoundException('Communication not found');
    const existing = await this.prisma.communication_recipients.findFirst({
      where: { tenant_id: tenantId, communication_id: dto.messageId },
      select: { id: true },
    });
    const patch = {
      ...(dto.status !== undefined ? { delivery_status: dto.status } : {}),
      ...(deliveredAt ? { delivered_at: deliveredAt } : {}),
      ...(readAt ? { read_at: readAt } : {}),
      updated_at: new Date(),
    };
    const row = existing
      ? await this.prisma.communication_recipients.update({
          where: { id: existing.id },
          data: patch,
        })
      : await this.prisma.communication_recipients.create({
          data: {
            tenant_id: tenantId,
            communication_id: dto.messageId,
            recipient_type: dto.channel ?? null,
            delivery_status: dto.status ?? 'sent',
            delivered_at: deliveredAt,
            read_at: readAt,
          },
        });
    return CommunicationDeliveryService.toStatus(dto.messageId, row);
  }

  async patchBroadcast(tenantId: string, id: string, dto: UpdateBroadcastDto) {
    const found = await this.prisma.broadcast_logs.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Broadcast ${id} not found`);
    const data: Prisma.broadcast_logsUncheckedUpdateInput = {
      updated_at: new Date(),
    };
    if (dto.sentCount !== undefined) data.sent_count = dto.sentCount;
    if (dto.deliveredCount !== undefined)
      data.delivered_count = dto.deliveredCount;
    if (dto.failedCount !== undefined) data.failed_count = dto.failedCount;
    await this.prisma.broadcast_logs.update({ where: { id }, data });
    return { success: true };
  }
}
