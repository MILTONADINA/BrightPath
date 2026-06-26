import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDraftDto } from './dto/communications.dto';
import {
  fetchSenderProfiles,
  fetchRecipientCounts,
  toCommunicationDetails,
} from './communications.helpers';

/**
 * Compose flow over the `communications` table — list, draft, send. Tenant-
 * scoped on top of RLS; sender profiles + recipient counts are composed via
 * secondary tenant-scoped queries. Drafts start in status 'draft'; send stamps
 * status 'sent' + sent_at.
 */
@Injectable()
export class CommunicationsComposeService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, limit = 20) {
    const take = Math.min(Math.max(limit, 1), 100);
    const rows = await this.prisma.communications.findMany({
      // Soft-deleted rows (status 'deleted') are excluded — the table has no
      // deleted_at column (migration is owner-gated), so deletion is modelled
      // on the existing status field.
      where: { tenant_id: tenantId, NOT: { status: 'deleted' } },
      orderBy: { created_at: 'desc' },
      take,
    });
    const [senders, counts] = await Promise.all([
      fetchSenderProfiles(
        this.prisma,
        rows.map((r) => r.sender_id).filter((v): v is string => !!v),
      ),
      fetchRecipientCounts(
        this.prisma,
        tenantId,
        rows.map((r) => r.id),
      ),
    ]);
    return rows.map((r) =>
      toCommunicationDetails(
        r,
        r.sender_id ? (senders.get(r.sender_id) ?? null) : null,
        counts.get(r.id) ?? { recipients: 0, sent: 0, failed: 0 },
      ),
    );
  }

  async createDraft(tenantId: string, senderId: string, dto: CreateDraftDto) {
    const data: Prisma.communicationsUncheckedCreateInput = {
      tenant_id: tenantId,
      type: dto.type,
      subject: dto.subject ?? '',
      body: dto.body,
      sender_id: senderId || null,
      status: 'draft',
    };
    const row = await this.prisma.communications.create({ data });
    const senders = await fetchSenderProfiles(this.prisma, [senderId]);
    return toCommunicationDetails(row, senders.get(senderId) ?? null, {
      recipients: 0,
      sent: 0,
      failed: 0,
    });
  }

  async send(tenantId: string, id: string) {
    const found = await this.ensureExists(tenantId, id);
    // Only drafts can be sent: an already-'sent' (or any non-draft) row must
    // not be re-sent, which would re-run the recipient fan-out. ensureExists
    // already 404s soft-deleted rows, so this also blocks resurrection.
    if (found.status !== 'draft') {
      throw new ConflictException(
        `Communication ${id} cannot be sent from status '${found.status}'`,
      );
    }
    const now = new Date();
    // F-040: the communication status flip and the recipient fan-out must be
    // atomic — otherwise a failure between them leaves a 'sent' communication
    // whose recipients are still 'pending' (or vice-versa).
    await this.prisma.$transaction([
      this.prisma.communications.update({
        where: { id },
        data: { status: 'sent', sent_at: now, updated_at: now },
      }),
      this.prisma.communication_recipients.updateMany({
        where: {
          tenant_id: tenantId,
          communication_id: id,
          delivery_status: 'pending',
        },
        data: { delivery_status: 'sent', updated_at: now },
      }),
    ]);
    return { id };
  }

  async softDelete(tenantId: string, id: string) {
    await this.ensureExists(tenantId, id);
    // Soft-delete via the status field (no deleted_at column; migration is
    // owner-gated). The list query filters status 'deleted' out.
    await this.prisma.communications.update({
      where: { id },
      data: { status: 'deleted', updated_at: new Date() },
    });
    return { id };
  }

  private async ensureExists(tenantId: string, id: string) {
    const found = await this.prisma.communications.findFirst({
      // Soft-deleted rows (status 'deleted') are excluded so they 404 on both
      // the send and re-delete paths — a deleted communication cannot be
      // resurrected back into the visible list.
      where: { id, tenant_id: tenantId, NOT: { status: 'deleted' } },
      select: { id: true, status: true },
    });
    if (!found) throw new NotFoundException(`Communication ${id} not found`);
    return found;
  }
}
