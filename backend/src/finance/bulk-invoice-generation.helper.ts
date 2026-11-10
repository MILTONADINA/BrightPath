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
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';
import { sanitizeImportError } from '../common/errors/sanitize-import-error';
import { Prisma } from '@prisma/client';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  BULK_INVOICE_ROLES,
  resolveBulkInvoicePreflight,
} from './bulk-invoice-preflight.helper';
import { DEFAULT_CURRENCY } from './currency-default';
import { assertBulkInvoiceApplicabilityLocked } from './bulk-invoice-applicability.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import {
  assertInvoiceBalanceInvariant,
  deriveInvoiceBalanceFromFacts,
  sumAppliedCorrections,
} from './invoice-balance-invariant.helper';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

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
  subtotal: unknown;
  discount_amount: unknown;
  total_amount: unknown;
  amount_paid: unknown;
  status: string;
  currency: string | null;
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
  const expectedSubtotal = money(total).plus(retained);
  const expectedTotal = expectedSubtotal.minus(money(invoice.discount_amount));
  if (
    expectedTotal.isNegative() ||
    !money(invoice.subtotal).equals(expectedSubtotal) ||
    !money(invoice.total_amount).equals(expectedTotal)
  ) {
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
    scope: ActorOrganizationScope;
  },
): Promise<ExistingBulkInvoice | null> {
  const dueDate = new Date(args.dueDate);
  return readFinanceCohortSnapshot(
    prisma,
    {
      tenantId: args.tenantId,
      context: 'Bulk invoice replay candidates',
      actorScope: args.scope,
      invoiceFilter: Prisma.sql`
        AND integrity_base_invoice.student_id = ${args.studentId}::uuid
        AND integrity_base_invoice.academic_year_id =
          ${args.academicYearId}::uuid
        AND integrity_base_invoice.term_id IS NOT DISTINCT FROM
          ${args.termId ?? null}::uuid
        AND integrity_base_invoice.due_date = ${dueDate}
        AND integrity_base_invoice.status NOT IN
          (${Prisma.join(TERMINAL_CREDIT_STATUSES)})
      `,
    },
    async (tx) => {
      let cursor: CreatedAtCursor | null = null;
      // R121-20 / INV-TRUTH-006: candidates stay page-local and the scan
      // returns immediately on the first identity match.
      for (;;) {
        const rows: ExistingBulkInvoice[] = await tx.invoices.findMany({
          where: {
            tenant_id: args.tenantId,
            student_id: args.studentId,
            academic_year_id: args.academicYearId,
            term_id: args.termId ?? null,
            due_date: dueDate,
            deleted_at: null,
            status: { notIn: TERMINAL_CREDIT_STATUSES },
          },
          select: {
            id: true,
            subtotal: true,
            discount_amount: true,
            total_amount: true,
            amount_paid: true,
            status: true,
            currency: true,
            // Relation integrity is proved before this complete child read;
            // filtering children first can erase poison into a false replay miss.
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
    },
  );
}

async function amendUncollectedInvoice(
  prisma: PrismaService,
  tenantId: string,
  invoice: ExistingBulkInvoice,
  lines: BulkLine[],
  total: string,
  currency: string,
  applicability: Parameters<typeof assertBulkInvoiceApplicabilityLocked>[1],
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await lockAndAssertInvoiceRelations(tx, {
      tenantId,
      invoiceId: invoice.id,
      context: 'Bulk invoice amendment',
      actorScope: applicability.scope,
    });
    await assertBulkInvoiceApplicabilityLocked(tx, applicability);
    const live = (await tx.invoices.findFirst({
      where: { id: invoice.id, tenant_id: tenantId, deleted_at: null },
      select: {
        id: true,
        subtotal: true,
        discount_amount: true,
        total_amount: true,
        amount_paid: true,
        status: true,
        currency: true,
        invoiceItems: {
          select: { fee_structure_id: true, amount: true },
        },
      },
    })) as ExistingBulkInvoice | null;
    if (!live) {
      throw new BadRequestException(
        'Bulk invoice changed concurrently; retry before applying an adjustment',
      );
    }
    if ((live.currency ?? DEFAULT_CURRENCY).toUpperCase() !== currency) {
      throw new BadRequestException(
        'An existing invoice in another currency requires an explicit adjustment',
      );
    }
    const priceChanged = !alreadyAtPrice(live, lines, total);
    const issueDraft = live.status === 'draft';
    if (!priceChanged && !issueDraft) return;
    if (money(live.amount_paid).greaterThan(0) || live.status === 'paid') {
      throw new BadRequestException(
        'A collected bulk invoice requires an explicit debit or credit adjustment',
      );
    }
    const selected = new Set(lines.map(({ fee_profile_id }) => fee_profile_id));
    const retained = live.invoiceItems
      .filter(
        ({ fee_structure_id }) =>
          !fee_structure_id || !selected.has(fee_structure_id),
      )
      .reduce(
        (sum, item) => sum.plus(money(item.amount)),
        new Prisma.Decimal(0),
      );
    const revisedSubtotal = money(total).plus(retained);
    const discount = money(live.discount_amount);
    if (discount.greaterThan(revisedSubtotal)) {
      throw new BadRequestException(
        'The retained invoice discount exceeds the revised subtotal; use an explicit adjustment',
      );
    }
    const revisedTotal = revisedSubtotal.minus(discount).toFixed(2);
    const appliedCorrections = await sumAppliedCorrections(
      tx,
      tenantId,
      live.id,
      currency,
    );
    const revisedBalance = deriveInvoiceBalanceFromFacts({
      total_amount: revisedTotal,
      amount_paid: 0,
      applied_corrections: appliedCorrections,
    }).toFixed(2);
    const claimed = await tx.invoices.updateMany({
      where: {
        id: live.id,
        tenant_id: tenantId,
        deleted_at: null,
        amount_paid: 0,
        discount_amount: live.discount_amount as never,
        total_amount: live.total_amount as never,
        status: live.status,
      },
      data: {
        ...(priceChanged
          ? {
              subtotal: revisedSubtotal.toFixed(2),
              total_amount: revisedTotal,
              balance: revisedBalance,
            }
          : {}),
        ...(issueDraft ? { status: 'pending' } : {}),
        updated_at: new Date(),
      },
    });
    if (claimed.count === 0) {
      throw new BadRequestException(
        'Bulk invoice changed concurrently; retry before applying an adjustment',
      );
    }
    await assertInvoiceBalanceInvariant(tx, tenantId, live.id);
    if (priceChanged) {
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
    }
    await lockAndAssertInvoiceRelations(tx, {
      tenantId,
      invoiceId: live.id,
      context: 'Amended bulk invoice',
      actorScope: applicability.scope,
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
  authorizedRoleRows?: readonly ActorRoleRow[];
  warn: (message: string) => void;
}) {
  const { prisma, invoices, userId, tenantId, dto, stamp } = args;
  const issueDate = await resolveTenantLocalDate(
    prisma,
    tenantId,
    new Date(stamp),
  );
  let dueDate: string;
  try {
    dueDate = (
      await resolveTenantCalendarDateInput(prisma, tenantId, dto.dueDate)
    )
      .toISOString()
      .slice(0, 10);
  } catch {
    throw new BadRequestException('dueDate must be a real Gregorian date');
  }
  if (dueDate < issueDate) {
    throw new BadRequestException(
      'dueDate must be on or after the tenant-local issue date',
    );
  }
  // Validate the COMPLETE fee/student/reference set and every school authority
  // before the first per-student mutation. A partial preflight must not produce
  // a partially billed cohort.
  const { structures, currency, scope } = await resolveBulkInvoicePreflight({
    prisma,
    tenantId,
    userId,
    dto,
    authorizedRoleRows: args.authorizedRoleRows,
  });
  const lines = structures.map((fee) => ({
    description: fee.name,
    amount: money(fee.amount).toFixed(2),
    fee_profile_id: fee.id,
  }));
  const total = lines
    .reduce((sum, line) => sum.plus(line.amount), new Prisma.Decimal(0))
    .toFixed(2);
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
        dueDate,
        lines,
        scope,
      });
      if (existing) {
        await amendUncollectedInvoice(
          prisma,
          tenantId,
          existing,
          lines,
          total,
          currency,
          {
            tenantId,
            studentId,
            academicYearId: dto.academicYearId,
            termId: dto.termId,
            structures,
            scope,
          },
        );
        created += 1;
        continue;
      }
      requestId = await resolveBulkInvoiceRequestId(prisma, {
        tenantId,
        studentId,
        academicYearId: dto.academicYearId,
        termId: dto.termId,
        dueDate,
        feeStructures: structures,
      });
      const invoice = await invoices.create(
        userId,
        {
          invoice_number: `BULK-${stamp}-${run}-${i}`,
          student_id: studentId,
          academic_year_id: dto.academicYearId,
          term_id: dto.termId,
          issue_date: issueDate,
          due_date: dueDate,
          total_amount: total,
          status: 'pending',
          client_request_id: requestId,
          items: lines,
        },
        {
          authorizedRoleRows: args.authorizedRoleRows,
          capabilityRoles: BULK_INVOICE_ROLES,
          currency,
          beforeInsert: (tx, lockedStudent) =>
            assertBulkInvoiceApplicabilityLocked(tx, {
              tenantId,
              studentId,
              academicYearId: dto.academicYearId,
              termId: dto.termId,
              structures,
              scope,
              lockedStudent,
            }),
        },
      );
      if (isTerminalBulkInvoice(invoice)) {
        throw new BadRequestException('Terminal invoice is not a replay');
      }
      created += 1;
    } catch (error) {
      const replay =
        requestId &&
        (await isBulkInvoiceReplay(prisma, tenantId, requestId, error, scope));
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
