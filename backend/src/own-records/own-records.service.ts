import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  OwnRecordChildPageDto,
  OwnRecordInvoicePageDto,
  OwnRecordPageQueryDto,
  OwnRecordPaymentPageDto,
} from './dto/own-records.dto';
import type { OwnRecordRequest } from './own-record.guard';

type Held = NonNullable<OwnRecordRequest['heldLearners']>;

const day = (value: Date) => value.toISOString().slice(0, 10);
const money = (value: Prisma.Decimal | null) => value?.toFixed(2) ?? '0.00';
const sizeOf = (query: OwnRecordPageQueryDto) => query.limit ?? 25;

function pageOf<T extends { id: string }>(rows: T[], size: number) {
  const items = rows.slice(0, size);
  return {
    items,
    next_cursor: rows.length > size ? (items.at(-1)?.id ?? null) : null,
  };
}

/**
 * Feature 30 FR-101 (PROVISIONAL): the own-record reads. The learners come from
 * the guard, never from the caller; every query carries the tenant. Nothing is
 * written.
 */
@Injectable()
export class OwnRecordsService {
  constructor(private readonly prisma: PrismaService) {}

  private scope(held: Held) {
    return {
      tenant_id: held.tenantId,
      student_id: { in: held.learners.map((learner) => learner.id) },
      deleted_at: null,
    };
  }

  async invoices(
    held: Held,
    query: OwnRecordPageQueryDto,
  ): Promise<OwnRecordInvoicePageDto> {
    const size = sizeOf(query);
    const where = { ...this.scope(held), status: { not: 'draft' as const } };
    // Prisma resolves a cursor by id alone: an id outside this reader's rows
    // must answer like an unknown one, never anchor the page.
    if (
      query.after &&
      !(await this.prisma.invoices.findFirst({
        where: { ...where, id: query.after },
        select: { id: true },
      }))
    ) {
      return { pagination: 'LIVE_KEYSET', next_cursor: null, items: [] };
    }
    const rows = await this.prisma.invoices.findMany({
      where,
      select: {
        id: true,
        invoice_number: true,
        issue_date: true,
        due_date: true,
        status: true,
        currency: true,
        total_amount: true,
        amount_paid: true,
      },
      orderBy: [{ due_date: 'desc' }, { id: 'desc' }],
      take: size + 1,
      ...(query.after ? { cursor: { id: query.after }, skip: 1 } : {}),
    });
    const page = pageOf(rows, size);
    return {
      pagination: 'LIVE_KEYSET',
      next_cursor: page.next_cursor,
      items: page.items.map((row) => ({
        ...row,
        issue_date: day(row.issue_date),
        due_date: day(row.due_date),
        total_amount: money(row.total_amount),
        amount_paid: money(row.amount_paid),
      })),
    };
  }

  async payments(
    held: Held,
    query: OwnRecordPageQueryDto,
  ): Promise<OwnRecordPaymentPageDto> {
    const size = sizeOf(query);
    const where = this.scope(held);
    if (
      query.after &&
      !(await this.prisma.payments.findFirst({
        where: { ...where, id: query.after },
        select: { id: true },
      }))
    ) {
      return { pagination: 'LIVE_KEYSET', next_cursor: null, items: [] };
    }
    const rows = await this.prisma.payments.findMany({
      where,
      select: {
        id: true,
        receipt_number: true,
        payment_date: true,
        payment_method: true,
        status: true,
        currency: true,
        amount: true,
      },
      orderBy: [{ payment_date: 'desc' }, { id: 'desc' }],
      take: size + 1,
      ...(query.after ? { cursor: { id: query.after }, skip: 1 } : {}),
    });
    const page = pageOf(rows, size);
    return {
      pagination: 'LIVE_KEYSET',
      next_cursor: page.next_cursor,
      items: page.items.map((row) => ({
        ...row,
        payment_date: day(row.payment_date),
        amount: money(row.amount),
      })),
    };
  }

  /** The guard's learners are ordered by id: the cursor is the last id. */
  children(held: Held, query: OwnRecordPageQueryDto): OwnRecordChildPageDto {
    const after = query.after?.toLowerCase();
    const rest = after
      ? held.learners.filter((learner) => learner.id > after)
      : held.learners;
    const page = pageOf(rest, sizeOf(query));
    return {
      pagination: 'LIVE_KEYSET',
      next_cursor: page.next_cursor,
      items: page.items.map((learner) => ({
        id: learner.id,
        display_name: `${learner.first_name} ${learner.last_name}`.trim(),
        admission_number: learner.admission_number,
      })),
    };
  }
}
