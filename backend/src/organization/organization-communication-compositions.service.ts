import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import {
  AUTHORITY_SCHEMA,
  type AuthorityActor,
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertLeafAuthority,
  auditAuthority,
  authorityError,
} from '../common/capabilities/institution-model-authority.capabilities';
import { InstitutionModelSandboxAdapter } from '../institution-model/institution-model-sandbox-adapter';
import {
  compositionDigest,
  deriveAudience,
  recheckRecipient,
  rejectClientRecipients,
} from './organization-communication-audience.helper';
import {
  InstitutionModelCompositionCreateDto,
  InstitutionModelDispatchDto,
  InstitutionModelLeafPageQueryDto,
} from './dto/organization-authority.dto';

const COMPOSITION_SELECT = {
  id: true, organization_id: true, purpose_id: true, channel: true, content_version: true,
  content_digest: true, subject: true, body: true, audience_count: true, author_id: true, created_at: true,
} as const;
const AUDIENCE_SELECT = {
  id: true, subject_id: true, recipient_id: true, status: true, denial_reason: true, dispatched_at: true,
} as const;

/**
 * FR-011: a current authorized author (exact-leaf grant + current assignment)
 * composes exact versioned content for one purpose; the audience is derived
 * server-side and snapshotted. Dispatch is a DISTINCT capability: before any
 * provider effect it rechecks the dispatcher, the author, the content digest
 * and each recipient's consent. Provider effect goes only through the sandbox
 * adapter (no live provider, no keys).
 */
@Injectable()
export class OrganizationCommunicationCompositionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sandbox: InstitutionModelSandboxAdapter,
  ) {}

  async compose(actor: AuthorityActor, dto: InstitutionModelCompositionCreateDto) {
    rejectClientRecipients(dto);
    const scope = { tenantId: actor.tenantId, organizationId: dto.organization_id };
    const content = {
      organization_id: dto.organization_id, purpose_id: dto.purpose_id, channel: dto.channel,
      content_version: dto.content_version, subject: dto.subject ?? null, body: sanitizeStoredRichContent(dto.body),
    };
    const digest = compositionDigest(content);
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      await assertLeafAuthority(this.prisma, actor, dto.organization_id, OPS.COMMUNICATION_COMPOSE);
      const where = { tenant_id: actor.tenantId, organization_id: dto.organization_id };
      const prior = await this.prisma.communication_compositions.findFirst({
        where: { ...where, intent_id: dto.intent_id },
        select: COMPOSITION_SELECT,
      });
      if (prior) {
        if (prior.content_digest !== digest) throw authorityError('INTENT_CONFLICT', 'Intent already used for different content');
        return prior;
      }
      return this.prisma.$transaction(async (tx) => {
        const audience = await deriveAudience(tx, scope, dto.purpose_id, dto.channel);
        const row = await tx.communication_compositions.create({
          data: {
            ...where, ...content, content_digest: digest, audience_count: audience.length,
            author_id: actor.userId, intent_id: dto.intent_id,
          },
          select: COMPOSITION_SELECT,
        });
        if (audience.length > 0) {
          await tx.communication_audience_snapshots.createMany({
            data: audience.map((member) => ({ ...where, composition_id: row.id, ...member, status: 'eligible' })),
          });
        }
        await auditAuthority(tx, actor, dto.organization_id, 'communication.composed', 'communication_composition', row.id, {
          purpose_id: dto.purpose_id, channel: dto.channel, content_version: dto.content_version, audience_count: audience.length,
        });
        return row;
      });
    });
  }

  async audience(actor: AuthorityActor, id: string, query: InstitutionModelLeafPageQueryDto) {
    const limit = query.limit ?? 25;
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      await assertLeafAuthority(this.prisma, actor, query.organization_id, OPS.COMMUNICATION_COMPOSE);
      await this.load(actor, query.organization_id, id);
      const where = { tenant_id: actor.tenantId, organization_id: query.organization_id, composition_id: id };
      const [rows, total] = await Promise.all([
        this.prisma.communication_audience_snapshots.findMany({
          where: { ...where, ...(query.after ? { id: { gt: query.after } } : {}) },
          select: AUDIENCE_SELECT, orderBy: { id: 'asc' }, take: limit + 1,
        }),
        this.prisma.communication_audience_snapshots.count({ where }),
      ]);
      return toIdCursorPage(rows, limit, total);
    });
  }

  async dispatch(actor: AuthorityActor, id: string, dto: InstitutionModelDispatchDto) {
    const leaf = dto.organization_id;
    const scope = { tenantId: actor.tenantId, organizationId: leaf };
    const where = { tenant_id: actor.tenantId, organization_id: leaf, composition_id: id };
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      await assertLeafAuthority(this.prisma, actor, leaf, OPS.COMMUNICATION_DISPATCH);
      const composition = await this.load(actor, leaf, id);
      // The author's authority is rechecked too: a revoked author's content is not sent.
      await assertLeafAuthority(this.prisma, { tenantId: actor.tenantId, userId: composition.author_id }, leaf, OPS.COMMUNICATION_COMPOSE);
      if (compositionDigest(composition) !== composition.content_digest) {
        throw authorityError('COMPOSITION_ALTERED', 'Composed content no longer matches its digest');
      }
      const replay = await this.prisma.communication_audience_snapshots.count({ where: { ...where, dispatch_intent_id: dto.intent_id } });
      if (replay === 0) {
        const pending = await this.prisma.communication_audience_snapshots.findMany({
          where: { ...where, status: 'eligible' },
          select: { id: true, consent_id: true, subject_id: true, recipient_id: true },
          orderBy: { id: 'asc' }, take: dto.limit ?? 25,
        });
        for (const snapshot of pending) {
          await this.dispatchOne(actor, composition, snapshot, dto.intent_id, scope);
        }
      }
      return this.summary(actor, leaf, id, dto.intent_id);
    });
  }

  private async dispatchOne(
    actor: AuthorityActor,
    composition: { id: string; purpose_id: string; channel: string },
    snapshot: { id: string; consent_id: string; subject_id: string; recipient_id: string },
    intentId: string,
    scope: { tenantId: string; organizationId: string },
  ) {
    const rowWhere = { id: snapshot.id, tenant_id: scope.tenantId, organization_id: scope.organizationId };
    // Claim first so a concurrent dispatcher can never produce a second effect;
    // a crash after the claim leaves 'dispatching' for reconciliation, never a resend.
    const claimed = await this.prisma.communication_audience_snapshots.updateMany({
      where: { ...rowWhere, status: 'eligible' },
      data: { status: 'dispatching', dispatch_intent_id: intentId, dispatched_by: actor.userId },
    });
    if (claimed.count !== 1) return;
    const verdict = await recheckRecipient(this.prisma, scope, snapshot, composition.purpose_id, composition.channel);
    const receipt = verdict.allowed ? this.sandbox.send(snapshot.id).receiptRef : null;
    await this.prisma.$transaction(async (tx) => {
      await tx.communication_audience_snapshots.updateMany({
        where: { ...rowWhere, status: 'dispatching' },
        data: {
          status: verdict.allowed ? 'sent_sandbox' : 'denied',
          denial_reason: verdict.allowed ? null : verdict.reason,
          sandbox_receipt_ref: receipt,
          dispatched_at: new Date(),
        },
      });
      await auditAuthority(tx, actor, scope.organizationId, 'communication.audience.rechecked', 'communication_audience_snapshot', snapshot.id, {
        composition_id: composition.id, outcome: verdict.allowed ? 'sent_sandbox' : verdict.reason,
      });
    });
  }

  private async summary(actor: AuthorityActor, leaf: string, id: string, intentId: string) {
    const where = { tenant_id: actor.tenantId, organization_id: leaf, composition_id: id };
    const [sent, denied, remaining] = await Promise.all([
      this.prisma.communication_audience_snapshots.count({ where: { ...where, dispatch_intent_id: intentId, status: 'sent_sandbox' } }),
      this.prisma.communication_audience_snapshots.count({ where: { ...where, dispatch_intent_id: intentId, status: 'denied' } }),
      this.prisma.communication_audience_snapshots.count({ where: { ...where, status: 'eligible' } }),
    ]);
    return { composition_id: id, attempted: sent + denied, sent_sandbox: sent, denied, remaining };
  }

  private async load(actor: AuthorityActor, leaf: string, id: string) {
    const row = await this.prisma.communication_compositions.findFirst({
      where: { id, tenant_id: actor.tenantId, organization_id: leaf },
      select: COMPOSITION_SELECT,
    });
    if (!row) throw new NotFoundException('Composition not found');
    return row;
  }
}
