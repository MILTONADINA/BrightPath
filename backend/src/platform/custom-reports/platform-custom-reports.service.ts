import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CUSTOM_REPORT_COLUMNS,
  isCustomReportSource,
  readSourcePage,
} from './custom-report-sources.helper';
import type {
  CreateCustomReportDto,
  CustomReportDto,
  CustomReportListDto,
  CustomReportPageQueryDto,
  CustomReportRunDto,
} from './custom-report.dto';

const DEFAULT_LIMIT = 25;
const WITH_COLUMNS = {
  columns: { orderBy: { position: 'asc' as const } },
};

interface StoredReport {
  id: string;
  tenant_id: string;
  name: string;
  description: string;
  data_source: string;
  created_by: string;
  created_at: Date;
  columns: { column_name: string }[];
}

const view = (row: StoredReport): CustomReportDto => ({
  id: row.id,
  tenant_id: row.tenant_id,
  name: row.name,
  description: row.description,
  data_source: row.data_source,
  columns: row.columns.map((c) => c.column_name),
  created_at: row.created_at.toISOString(),
});

/** FR-022 to FR-024. Admission is the controller's grant guard. */
@Injectable()
export class PlatformCustomReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: CustomReportPageQueryDto): Promise<CustomReportListDto> {
    const limit = query.limit ?? DEFAULT_LIMIT;
    const rows = await this.prisma.platform_custom_reports.findMany({
      where: query.cursor ? { id: { gt: query.cursor } } : {},
      include: WITH_COLUMNS,
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const kept = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET',
      items: kept.map(view),
      next_cursor: rows.length > limit ? (kept.at(-1)?.id ?? null) : null,
    };
  }

  async create(
    actorId: string,
    dto: CreateCustomReportDto,
  ): Promise<CustomReportDto> {
    this.assertColumns(dto.data_source, dto.columns);
    const replay = await this.byIntent(actorId, dto);
    if (replay) return replay;
    const school = await this.prisma.tenants.findUnique({
      where: { id: dto.tenant_id },
      select: { id: true },
    });
    if (!school) throw new NotFoundException('School not found');
    try {
      const row = await this.prisma.platform_custom_reports.create({
        data: {
          tenant_id: dto.tenant_id,
          name: dto.name,
          description: dto.description ?? '',
          data_source: dto.data_source,
          created_by: actorId,
          intent_id: dto.intent_id,
          columns: {
            create: dto.columns.map((column_name, position) => ({
              column_name,
              position,
            })),
          },
        },
        include: WITH_COLUMNS,
      });
      return view(row);
    } catch (error) {
      // A concurrent create under the same intent won the unique key.
      if ((error as { code?: string }).code !== 'P2002') throw error;
      const winner = await this.byIntent(actorId, dto);
      if (!winner) throw error;
      return winner;
    }
  }

  async run(
    reportId: string,
    query: CustomReportPageQueryDto,
  ): Promise<CustomReportRunDto> {
    const report = await this.prisma.platform_custom_reports.findUnique({
      where: { id: reportId },
      include: WITH_COLUMNS,
    });
    if (!report) throw new NotFoundException('Report not found');
    const columns = report.columns.map((c) => c.column_name);
    const source = report.data_source;
    // Re-checked at run time: a stored name never widens what is read.
    this.assertColumns(source, columns);
    if (!isCustomReportSource(source)) throw new BadRequestException();
    const page = await readSourcePage(this.prisma, {
      source,
      tenantId: report.tenant_id,
      columns,
      limit: query.limit ?? DEFAULT_LIMIT,
      cursor: query.cursor,
    });
    return { columns, ...page };
  }

  private assertColumns(source: string, columns: readonly string[]): void {
    const allowed: readonly string[] = isCustomReportSource(source)
      ? CUSTOM_REPORT_COLUMNS[source]
      : [];
    if (columns.length === 0 || columns.some((c) => !allowed.includes(c)))
      throw new BadRequestException('Unknown column for this data source');
  }

  private async byIntent(
    actorId: string,
    dto: CreateCustomReportDto,
  ): Promise<CustomReportDto | null> {
    const stored = await this.prisma.platform_custom_reports.findUnique({
      where: { intent_id: dto.intent_id },
      include: WITH_COLUMNS,
    });
    if (!stored) return null;
    const answer = view(stored);
    const same =
      stored.created_by === actorId &&
      answer.tenant_id === dto.tenant_id &&
      answer.name === dto.name &&
      answer.description === (dto.description ?? '') &&
      answer.data_source === dto.data_source &&
      answer.columns.join() === dto.columns.join();
    if (!same)
      throw new ConflictException('This intent_id recorded a different report');
    return answer;
  }
}
