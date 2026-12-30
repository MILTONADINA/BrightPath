import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import { SupabaseService } from '../supabase/supabase.service';
import { EmailService } from './email/email.service';
import { CreateDraftDto } from './dto/communications.dto';
import { dispatchCommunicationRecipients } from './communications-dispatch.helper';
import {
  fetchSenderProfiles,
  fetchRecipientCounts,
  toCommunicationDetails,
} from './communications.helpers';
import {
  communicationActorWhere,
  type CommunicationActorContext,
} from './communication-actor-scope.helper';
import { claimCommunicationDispatch } from './communication-paid-dispatch-governance.helper';

/**
 * Compose flow over the `communications` table — list, draft, send. Tenant-
 * scoped on top of RLS; sender profiles + recipient counts are composed via
 * secondary tenant-scoped queries. Drafts start in status 'draft'; send stamps
 * status 'queued', dispatches each durable recipient row, then reconciles the
 * aggregate from provider/queue acknowledgement.
 */
@Injectable()
export class CommunicationsComposeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly supabase: SupabaseService,
  ) {}

  async list(tenantId: string, actor: CommunicationActorContext, limit = 20) {
    const take = Math.min(Math.max(limit, 1), 100);
    const rows = await this.prisma.communications.findMany({
      // Soft-deleted rows (status 'deleted') are excluded — the table has no
      // deleted_at column (migration is owner-gated), so deletion is modelled
      // on the existing status field.
      where: {
        tenant_id: tenantId,
        NOT: { status: 'deleted' },
        ...communicationActorWhere(actor),
      },
      orderBy: { created_at: 'desc' },
      take,
    });
    const [senders, counts] = await Promise.all([
      fetchSenderProfiles(
        this.prisma,
        tenantId,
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
      body: sanitizeStoredRichContent(dto.body),
      sender_id: senderId || null,
      status: 'draft',
    };
    const row = await this.prisma.communications.create({ data });
    const senders = await fetchSenderProfiles(this.prisma, tenantId, [
      senderId,
    ]);
    return toCommunicationDetails(row, senders.get(senderId) ?? null, {
      recipients: 0,
      sent: 0,
      failed: 0,
    });
  }

  async send(tenantId: string, id: string, actor: CommunicationActorContext) {
    const { communication, paidPermit } = await claimCommunicationDispatch(
      this.prisma,
      tenantId,
      id,
      actor,
    );

    const outcome = await dispatchCommunicationRecipients(
      this.prisma,
      this.email,
      this.supabase,
      tenantId,
      communication,
      paidPermit,
    );
    const { sent, total } = outcome;
    const status =
      sent === total && sent > 0 ? 'sent' : sent ? 'partial' : 'failed';
    const now = new Date();
    await this.prisma.communications.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: 'queued',
        ...communicationActorWhere(actor),
      },
      data: { status, sent_at: sent ? now : null, updated_at: now },
    });
    return { id, status: 'accepted', queued: total };
  }

  async softDelete(
    tenantId: string,
    id: string,
    actor: CommunicationActorContext,
  ) {
    const found = await this.ensureExists(tenantId, id, actor);
    if (found.status === 'queued') {
      throw new ConflictException('Communication delivery is already queued');
    }
    const deleted = await this.prisma.communications.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: found.status,
        ...communicationActorWhere(actor),
      },
      data: { status: 'deleted', updated_at: new Date() },
    });
    if (deleted.count !== 1) {
      throw new ConflictException('Communication state changed; retry safely');
    }
    return { id };
  }

  private async ensureExists(
    tenantId: string,
    id: string,
    actor: CommunicationActorContext,
  ) {
    const found = await this.prisma.communications.findFirst({
      // Soft-deleted rows (status 'deleted') are excluded so they 404 on both
      // the send and re-delete paths — a deleted communication cannot be
      // resurrected back into the visible list.
      where: {
        id,
        tenant_id: tenantId,
        NOT: { status: 'deleted' },
        ...communicationActorWhere(actor),
      },
      select: { id: true, status: true, type: true, subject: true, body: true },
    });
    if (!found) throw new NotFoundException(`Communication ${id} not found`);
    return found;
  }
}
