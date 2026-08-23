import { BadRequestException, Logger } from '@nestjs/common';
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
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { sanitizeImportError } from '../common/errors/sanitize-import-error';
import { Prisma } from '@prisma/client';

const logger = new Logger('BulkInvoiceGeneration');

const money = (value: unknown) =>
  new Prisma.Decimal((value ?? 0) as Prisma.Decimal.Value).toDecimalPlaces(2);

interface BulkLine {
  description: string;
  amount: string;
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
  total: string,
): boolean {
  const selected = new Set(lines.map(({ fee_profile_id }) => fee_profile_id));
  const retained = invoice.invoiceItems
    .filter(
      ({ fee_structure_id }) =>
        !fee_structure_id || !selected.has(fee_structure_id),
    )
    .reduce((sum, item) => sum.plus(money(item.amount)), new Prisma.Decimal(0));
  if (!money(invoice.total_amount).equals(money(total).plus(retained))) {
    return false;
  }
  const actual = new Map(
    invoice.invoiceItems.map((item) => [
      item.fee_structure_id,
      money(item.amount).toFixed(2),
    ]),
  );
  return lines.every(
    (line) => actual.get(line.fee_profile_id) === money(line.amount).toFixed(2),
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
  total: string,
): Promise<void> {
  if (alreadyAtPrice(invoice, lines, total)) return;
  if (money(invoice.amount_paid).greaterThan(0) || invoice.status === 'paid') {
    throw new BadRequestException(
      'A collected bulk invoice requires an explicit debit or credit adjustment',
    );
  }
  const selected = new Set(lines.map(({ fee_profile_id }) => fee_profile_id));
  const retained = invoice.invoiceItems
    .filter(
      ({ fee_structure_id }) =>
        !fee_structure_id || !selected.has(fee_structure_id),
    )
    .reduce((sum, item) => sum.plus(money(item.amount)), new Prisma.Decimal(0));
  const revisedTotal = money(total).plus(retained).toFixed(2);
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
        subtotal: revisedTotal,
        total_amount: revisedTotal,
        balance: revisedTotal,
        updated_at: new Date(),
      },
    });
    if (claimed.count === 0) {
      throw new BadRequestException(
        'Bulk invoice changed concurrently; retry before applying an adjustment',
      );
    }
    await tx.invoice_items.deleteMany({
      where: {
        invoice_id: invoice.id,
        tenant_id: tenantId,
        fee_structure_id: { in: [...selected] },
      },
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
    amount: money(fee.amount).toFixed(2),
    fee_profile_id: fee.id,
  }));
  const total = lines
    .reduce((sum, line) => sum.plus(line.amount), new Prisma.Decimal(0))
    .toFixed(2);
  const issueDate = await resolveTenantLocalDate(
    prisma,
    tenantId,
    new Date(stamp),
  );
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
      const safeMessage =
        error instanceof BadRequestException
          ? error.message
          : sanitizeImportError(logger, error, i + 1);
      args.warn(`Bulk invoice generation failed for student ${studentId}`);
      errors.push({ studentId, error: safeMessage });
    }
  }
  return { created, failed: errors.length, errors };
}
