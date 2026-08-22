import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { InvoicesService } from './invoices.service';
import { BulkInvoiceDto } from './dto/bulk-invoice.dto';
import {
  isBulkInvoiceReplay,
  isTerminalBulkInvoice,
  resolveBulkInvoiceRequestId,
} from './bulk-invoice-idempotency.helper';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';

const moneyCents = (value: unknown) => Math.round(Number(value ?? 0) * 100);
const amount = (value: unknown) => Number(value ?? 0);

interface BulkLine {
  description: string;
  amount: number; // justified: INV-MONEY-002 — compared only via moneyCents() (integer cents), never accumulated
  fee_profile_id: string;
}

interface ExistingBulkInvoice {
  id: string;
  total_amount: unknown;
  amount_paid: unknown;
  status: string;
  invoiceItems: Array<{ fee_structure_id: string | null; amount: unknown }>;
}

function sameFeeSet(invoice: ExistingBulkInvoice, lines: BulkLine[]): boolean {
  const actual = invoice.invoiceItems
    .map(({ fee_structure_id }) => fee_structure_id)
    .filter((id): id is string => !!id)
    .sort();
  const wanted = lines.map(({ fee_profile_id }) => fee_profile_id).sort();
  return JSON.stringify(actual) === JSON.stringify(wanted);
}

function alreadyAtPrice(
  invoice: ExistingBulkInvoice,
  lines: BulkLine[],
  total: number,
): boolean {
  if (moneyCents(invoice.total_amount) !== moneyCents(total)) return false;
  const actual = new Map(
    invoice.invoiceItems.map((item) => [
      item.fee_structure_id,
      moneyCents(item.amount),
    ]),
  );
  return lines.every(
    (line) => actual.get(line.fee_profile_id) === moneyCents(line.amount),
  );
}

async function findLogicalInvoice(
  prisma: PrismaService,
  args: {
    tenantId: string;
    studentId: string;
    academicYearId: string;
    termId?: string;
    dueDate: string;
    lines: BulkLine[];
  },
): Promise<ExistingBulkInvoice | null> {
  let cursor: CreatedAtCursor | null = null;
  // R121-20 / INV-TRUTH-006: candidates stay page-local and the scan returns
  // immediately on the first identity match; it never materialises the sweep.
  for (;;) {
    const rows: ExistingBulkInvoice[] = await prisma.invoices.findMany({
      // INV-TRUTH-004: fee-set equality is evaluated in memory, so a full page
      // is not absence; follow the stable cursor until a match or a short page.
      where: {
        tenant_id: args.tenantId,
        student_id: args.studentId,
        academic_year_id: args.academicYearId,
        term_id: args.termId ?? null,
        due_date: new Date(args.dueDate),
        deleted_at: null,
        status: { notIn: TERMINAL_CREDIT_STATUSES },
      },
      select: {
        id: true,
        total_amount: true,
        amount_paid: true,
        status: true,
        invoiceItems: {
          select: { fee_structure_id: true, amount: true },
        },
      },
      orderBy: { id: 'asc' },
      take: 50,
      ...createdAtCursorArgs(cursor),
    });
    const match = rows.find((row) => sameFeeSet(row, args.lines));
    if (match) return match;
    if (rows.length < 50) return null;
    cursor = { id: rows[rows.length - 1].id };
  }
}

async function amendUncollectedInvoice(
  prisma: PrismaService,
  tenantId: string,
  invoice: ExistingBulkInvoice,
  lines: BulkLine[],
  total: number,
): Promise<void> {
  if (alreadyAtPrice(invoice, lines, total)) return;
  if (moneyCents(invoice.amount_paid) > 0 || invoice.status === 'paid') {
    throw new BadRequestException(
      'A collected bulk invoice requires an explicit debit or credit adjustment',
    );
  }
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.invoices.updateMany({
      where: {
        id: invoice.id,
        tenant_id: tenantId,
        deleted_at: null,
        amount_paid: 0,
        total_amount: invoice.total_amount as never,
        status: { notIn: TERMINAL_CREDIT_STATUSES },
      },
      data: {
        subtotal: total,
        total_amount: total,
        balance: total,
        updated_at: new Date(),
      },
    });
    if (claimed.count === 0) {
      throw new BadRequestException(
        'Bulk invoice changed concurrently; retry before applying an adjustment',
      );
    }
    await tx.invoice_items.deleteMany({
      where: { invoice_id: invoice.id, tenant_id: tenantId },
    });
    await tx.invoice_items.createMany({
      data: lines.map((line) => ({
        invoice_id: invoice.id,
        tenant_id: tenantId,
        description: line.description,
        amount: line.amount,
        fee_structure_id: line.fee_profile_id,
        quantity: 1,
        unit_price: line.amount,
      })),
    });
  });
}

export async function bulkGenerateInvoices(args: {
  prisma: PrismaService;
  invoices: InvoicesService;
  userId: string;
  tenantId: string;
  dto: BulkInvoiceDto;
  stamp: number;
  warn: (message: string) => void;
}) {
  const { prisma, invoices, userId, tenantId, dto, stamp } = args;
  const structures = await prisma.fee_structures.findMany({
    where: {
      id: { in: dto.feeStructureIds },
      tenant_id: tenantId,
      is_active: true,
      deleted_at: null,
    },
    select: { id: true, name: true, amount: true },
    take: 100,
  });
  if (structures.length === 0) {
    throw new BadRequestException('No active fee structures were selected');
  }
  const lines = structures.map((fee) => ({
    description: fee.name,
    amount: amount(fee.amount),
    fee_profile_id: fee.id,
  }));
  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  const issueDate = new Date(stamp).toISOString().slice(0, 10);
  const run = randomUUID().split('-')[0].toUpperCase();
  let created = 0;
  const errors: { studentId: string; error: string }[] = [];

  for (let i = 0; i < dto.studentIds.length; i += 1) {
    const studentId = dto.studentIds[i];
    let requestId: string | undefined;
    try {
      const existing = await findLogicalInvoice(prisma, {
        tenantId,
        studentId,
        academicYearId: dto.academicYearId,
        termId: dto.termId,
        dueDate: dto.dueDate,
        lines,
      });
      if (existing) {
        await amendUncollectedInvoice(prisma, tenantId, existing, lines, total);
        created += 1;
        continue;
      }
      requestId = await resolveBulkInvoiceRequestId(prisma, {
        tenantId,
        studentId,
        academicYearId: dto.academicYearId,
        termId: dto.termId,
        dueDate: dto.dueDate,
        feeStructures: structures,
      });
      const invoice = await invoices.create(userId, {
        invoice_number: `BULK-${stamp}-${run}-${i}`,
        student_id: studentId,
        academic_year_id: dto.academicYearId,
        term_id: dto.termId,
        issue_date: issueDate,
        due_date: dto.dueDate,
        total_amount: total,
        status: 'pending',
        client_request_id: requestId,
        items: lines,
      });
      if (isTerminalBulkInvoice(invoice)) {
        throw new BadRequestException('Terminal invoice is not a replay');
      }
      created += 1;
    } catch (error) {
      const replay =
        requestId &&
        (await isBulkInvoiceReplay(prisma, tenantId, requestId, error));
      if (replay) {
        created += 1;
        continue;
      }
      const message = error instanceof Error ? error.message : String(error);
      args.warn(
        `Bulk invoice generation failed for student ${studentId}: ${message}`,
      );
      errors.push({ studentId, error: message });
    }
  }
  return { created, failed: errors.length, errors };
}
