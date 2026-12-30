import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateMessageTemplateDto,
  UpdateMessageTemplateDto,
} from './dto/message-template.dto';
import { MessageTemplatePageQueryDto } from './dto/message-template-page-query.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  emptyCursorPage,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import { financeForbidden } from './finance-refusal';

type Row = {
  id: string;
  tenant_id: string;
  name: string;
  category: string | null;
  subject: string | null;
  body: string;
  channel: string[];
  variables: string[];
  is_default: boolean | null;
  created_at: Date | null;
};

/**
 * Finance message templates CRUD. The portal's single `type` maps to the DB
 * channel[] (and category). Tenant from the JWT.
 */
@Injectable()
export class FinanceMessageTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private toDto(m: Row) {
    return {
      id: m.id,
      tenant_id: m.tenant_id,
      name: m.name,
      type: m.channel?.[0] ?? 'email',
      category: m.category ?? undefined,
      subject: m.subject ?? undefined,
      body: m.body,
      variables: m.variables ?? [],
      is_default: m.is_default ?? false,
      created_at: m.created_at,
    };
  }

  /** One bounded page, newest first, with a stable keyset continuation. */
  async list(userId: string, query: MessageTemplatePageQueryDto = {}) {
    const limit = Math.min(Math.max(query.limit ?? 50, 1), 100);
    const t = await this.tenant(userId);
    if (!t) return emptyCursorPage(limit);
    const where = {
      tenant_id: t,
      ...(query.type ? { channel: { has: query.type } } : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.message_templates.count({ where }),
      this.prisma.message_templates.findMany({
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
        where,
        take: limit + 1,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    ]);
    const page = toCursorPage(rows as Row[], limit, total);
    return { ...page, data: page.data.map((r) => this.toDto(r)) };
  }

  async create(userId: string, dto: CreateMessageTemplateDto) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const row = await this.prisma.message_templates.create({
      data: {
        tenant_id: t,
        name: dto.name,
        category: dto.category ?? dto.type,
        channel: [dto.type],
        subject: dto.subject ?? null,
        body: sanitizeStoredRichContent(dto.body), // feature-09 FR-025
        variables: dto.variables ?? [],
        is_default: dto.is_default ?? false,
      },
    });
    return this.toDto(row);
  }

  async update(userId: string, id: string, dto: UpdateMessageTemplateDto) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const data: Record<string, unknown> = { updated_at: new Date() };
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.type !== undefined) data.channel = [dto.type];
    if (dto.category !== undefined) data.category = dto.category;
    if (dto.subject !== undefined) data.subject = dto.subject;
    if (dto.body !== undefined) data.body = sanitizeStoredRichContent(dto.body);
    if (dto.variables !== undefined) data.variables = dto.variables;
    if (dto.is_default !== undefined) data.is_default = dto.is_default;
    const { count } = await this.prisma.message_templates.updateMany({
      where: { id, tenant_id: t },
      data,
    });
    if (count === 0) throw new NotFoundException('Template not found');
    const row = await this.prisma.message_templates.findFirst({
      where: { id, tenant_id: t },
    });
    return this.toDto(row as Row);
  }

  async remove(userId: string, id: string) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const { count } = await this.prisma.message_templates.deleteMany({
      where: { id, tenant_id: t },
    });
    if (count === 0) throw new NotFoundException('Template not found');
    return { success: true };
  }
}
