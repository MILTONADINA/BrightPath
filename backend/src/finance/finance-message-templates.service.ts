import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateMessageTemplateDto,
  UpdateMessageTemplateDto,
} from './dto/message-template.dto';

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

  async list(userId: string, type?: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.message_templates.findMany({
      where: { tenant_id: t, ...(type ? { channel: { has: type } } : {}) },
      take: 500,
      orderBy: { created_at: 'desc' },
    });
    return rows.map((r) => this.toDto(r as Row));
  }

  async create(userId: string, dto: CreateMessageTemplateDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const row = await this.prisma.message_templates.create({
      data: {
        tenant_id: t,
        name: dto.name,
        category: dto.category ?? dto.type,
        channel: [dto.type],
        subject: dto.subject ?? null,
        body: dto.body,
        variables: dto.variables ?? [],
        is_default: dto.is_default ?? false,
      },
    });
    return this.toDto(row);
  }

  async update(userId: string, id: string, dto: UpdateMessageTemplateDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const data: Record<string, unknown> = { updated_at: new Date() };
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.type !== undefined) data.channel = [dto.type];
    if (dto.category !== undefined) data.category = dto.category;
    if (dto.subject !== undefined) data.subject = dto.subject;
    if (dto.body !== undefined) data.body = dto.body;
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
    if (!t) throw new ForbiddenException('No tenant context');
    const { count } = await this.prisma.message_templates.deleteMany({
      where: { id, tenant_id: t },
    });
    if (count === 0) throw new NotFoundException('Template not found');
    return { success: true };
  }
}
