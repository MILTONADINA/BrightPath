import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveBulkNoticeRecipients } from './bulk-notice-audience.helper';
import {
  decideBulkNoticeIn,
  type DecideArgs,
} from './bulk-notice-decide.helper';
import { withLeftOutPreview } from './bulk-notice-left-out.helper';
import {
  DEFAULT_PAGE,
  afterClass,
  afterNotice,
  pageOf,
} from './bulk-notice-page.helper';
import { toBulkNoticeViews } from './bulk-notice-view.helper';
import {
  BULK_NOTICE_TRANSPORT,
  type BulkNoticeTransport,
} from './bulk-notice.transport';
import type {
  BulkNoticePageQueryDto,
  CreateBulkNoticeDto,
} from './dto/bulk-notice.dto';

export interface BulkNoticeActor {
  tenantId: string;
  actorId: string;
  schools: string[];
}

/** features/feature-09 FR-029/FR-030: school scope is the grant door's answer. */
@Injectable()
export class BulkNoticeService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(BULK_NOTICE_TRANSPORT)
    private readonly transport: BulkNoticeTransport,
  ) {}

  async audiences(actor: BulkNoticeActor, query: BulkNoticePageQueryDto) {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: { in: actor.schools },
    };
    const after = await afterClass(this.prisma, scope, query.cursor);
    const rows = await this.prisma.classes.findMany({
      where: { ...scope, is_active: true, ...after },
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
      take: (query.limit ?? DEFAULT_PAGE) + 1,
    });
    const page = pageOf(rows, query.limit ?? DEFAULT_PAGE);
    return {
      pagination: 'LIVE_KEYSET' as const,
      items: page.items.map((c) => ({ class_id: c.id, class_name: c.name })),
      next_cursor: page.next_cursor,
    };
  }

  /** `own`: the caller's notices. Otherwise the school's pending ones. */
  async list(
    actor: BulkNoticeActor,
    query: BulkNoticePageQueryDto,
    own: boolean,
  ) {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: { in: actor.schools },
      ...(own ? { requested_by: actor.actorId } : {}),
    };
    const after = await afterNotice(this.prisma, scope, query.cursor);
    const rows = await this.prisma.bulk_notices.findMany({
      where: { ...scope, ...(own ? {} : { status: 'pending' }), ...after },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: (query.limit ?? DEFAULT_PAGE) + 1,
    });
    const page = pageOf(rows, query.limit ?? DEFAULT_PAGE);
    const views = await toBulkNoticeViews(
      this.prisma,
      actor.tenantId,
      actor.actorId,
      page.items,
    );
    return {
      pagination: 'LIVE_KEYSET' as const,
      items: own
        ? views
        : await withLeftOutPreview(
            this.prisma,
            actor.tenantId,
            page.items,
            views,
          ),
      next_cursor: page.next_cursor,
    };
  }

  async draft(actor: BulkNoticeActor, dto: CreateBulkNoticeDto) {
    const digest = createHash('sha256')
      .update(JSON.stringify([dto.class_id, dto.title, dto.body]))
      .digest('hex');
    const replay = () =>
      this.prisma.bulk_notices.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
    let row = await replay();
    if (!row) {
      const klass = await this.prisma.classes.findFirst({
        where: {
          id: dto.class_id,
          tenant_id: actor.tenantId,
          organization_id: { in: actor.schools },
          is_active: true,
        },
        select: { organization_id: true },
      });
      if (!klass) throw new NotFoundException('Class not found');
      try {
        row = await this.prisma.$transaction(async (tx) => {
          const recipients = await resolveBulkNoticeRecipients(
            tx,
            actor.tenantId,
            klass.organization_id,
            dto.class_id,
          );
          const created = await tx.bulk_notices.create({
            data: {
              tenant_id: actor.tenantId,
              organization_id: klass.organization_id,
              class_id: dto.class_id,
              title: dto.title,
              body: dto.body,
              requested_by: actor.actorId,
              status: 'pending',
              estimated_count: recipients.length,
              recipient_count: 0,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await tx.audit_logs.create({
            data: {
              tenant_id: actor.tenantId,
              user_id: actor.actorId,
              action: 'CREATE',
              resource_type: 'bulk_notice',
              resource_id: created.id,
              changes: { status: 'pending', recipients: recipients.length },
              status: 'success',
            },
          });
          return created;
        });
      } catch (error) {
        // A concurrent draft of the same intent won the unique key.
        row = await replay();
        if (!row) throw error;
      }
    }
    if (row.requested_by !== actor.actorId || row.request_digest !== digest) {
      throw new ConflictException('BULK_NOTICE_INTENT_REUSED');
    }
    return this.view(actor, row);
  }

  async decide(args: DecideArgs) {
    const { notice, leftOut } = await this.prisma.$transaction((tx) =>
      decideBulkNoticeIn(tx, this.transport, args),
    );
    const view = await this.view(args, notice);
    // The decider never drafted it: no drafting estimate to subtract from.
    const told = { ...view, estimated_count: view.recipient_count };
    return leftOut ? { ...told, left_out: leftOut } : told;
  }

  private async view(
    actor: { tenantId: string; actorId: string },
    row: Parameters<typeof toBulkNoticeViews>[3][number],
  ) {
    const [view] = await toBulkNoticeViews(
      this.prisma,
      actor.tenantId,
      actor.actorId,
      [row],
    );
    return view;
  }
}
