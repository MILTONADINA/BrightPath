import { CHARGE_NUMBER_PREFIXES } from '../finance-collection/obligations/finance-obligation-billed.helper';
import type { FrozenFeeLine } from '../finance-collection/obligations/finance-obligation-capture.helper';
import { checkCharges } from '../finance-collection/obligations/finance-obligation-charge.helper';
import { billingPeriod } from './fee-billing-period.helper';
import {
  requireFeeWriteGrant,
  FeeAuthorityLost,
} from './fee-write-grant.helper';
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
import { assertBulkInvoiceApplicabilityLocked } from './bulk-invoice-applicability.helper';
import { lockAndAssertInvoiceRelations } from './finance-exact-relation-guard.helper';
import type { CreateInvoiceWithItemsDto } from './dto/create-invoice.dto';
import { readFinanceCohortSnapshot } from './finance-relation-integrity-preflight.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { writeFinanceLegacyAudit } from './finance-legacy-audit.helper';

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
            NOT: CHARGE_NUMBER_PREFIXES.map((prefix) => ({
              invoice_number: { startsWith: prefix },
            })),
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
  feePolicyVersionId: string,
  actorId: string,
  refuseBilled: (
    tx: Prisma.TransactionClient,
    draftId: string,
  ) => Promise<void>,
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
        organization_id: true,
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
    })) as (ExistingBulkInvoice & { organization_id?: string | null }) | null;
    if (!live) {
      throw new BadRequestException(
        'Bulk invoice changed concurrently; retry before applying an adjustment',
      );
    }
    // FR-009: an invoice without an explicit currency is never assumed to be
    // in any default currency.
    if (!live.currency || live.currency.toUpperCase() !== currency) {
      throw new BadRequestException(
        'An existing invoice in another or no currency requires an explicit adjustment',
      );
    }
    // FR-014 / US-19.2: an issued invoice is never re-priced in place; a
    // changed fee is corrected by a credit or issued from a new version.
    if (!alreadyAtPrice(live, lines, total)) {
      throw new BadRequestException(
        'An existing invoice is never re-priced in place; correct it with a credit or a new fee-policy version',
      );
    }
    const issueDraft = live.status === 'draft';
    if (!issueDraft) return;
    await refuseBilled(tx, live.id);
    const claimed = await tx.invoices.updateMany({
      where: {
        id: live.id,
        tenant_id: tenantId,
        deleted_at: null,
        amount_paid: 0,
        discount_amount: live.discount_amount as never,
        total_amount: live.total_amount as never,
        status: 'draft',
      },
      data: {
        status: 'pending',
        fee_policy_version_id: feePolicyVersionId,
        updated_at: new Date(),
      },
    });
    if (claimed.count === 0) {
      throw new BadRequestException(
        'Bulk invoice changed concurrently; retry before applying an adjustment',
      );
    }
    await lockAndAssertInvoiceRelations(tx, {
      tenantId,
      invoiceId: live.id,
      context: 'Amended bulk invoice',
      actorScope: applicability.scope,
    });
    // FR-004: issuing the draft and its audit fact commit together.
    await writeFinanceLegacyAudit(tx, {
      tenantId,
      actorId,
      resourceType: 'Invoice',
      resourceId: live.id,
      organizationId: live.organization_id ?? null,
      action: 'finance.invoice.bulk_draft_issued',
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
  grantScope?: ActorOrganizationScope;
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
  const { structures, currency, scope, version } =
    await resolveBulkInvoicePreflight({
      prisma,
      tenantId,
      userId,
      dto,
      grantScope: args.grantScope,
      authorizedRoleRows: args.authorizedRoleRows,
    });
  // US-19.2: billed name and amount come from the frozen published version,
  // never from the live, editable fee structure.
  const lines = structures.map((fee) => {
    const frozen = version.lines.get(fee.id);
    if (!frozen) {
      throw new BadRequestException(
        'The published fee-policy version has no frozen line for a selected fee',
      );
    }
    return {
      description: frozen.name,
      amount: money(frozen.amount).toFixed(2),
      fee_profile_id: fee.id,
    };
  });
  const charged: FrozenFeeLine[] = lines.map((line) => {
    const frequency = version.frequencies.get(line.fee_profile_id);
    return {
      fee_structure_id: line.fee_profile_id,
      fee_item_id: null,
      grade_level_id: null,
      term_id: null,
      name: line.description,
      amount: line.amount,
      ...(frequency ? { period: billingPeriod(frequency) } : {}),
    };
  });
  // FR-019.a: a learner billed for any of these fees is skipped whole.
  const refuseBilled =
    (studentId: string) =>
    async (tx: Prisma.TransactionClient, draftId?: string) => {
      await requireFeeWriteGrant(
        tx,
        tenantId,
        version.organizationId,
        userId,
        'finance.invoice.issue',
      );
      const check = await checkCharges(
        tx,
        {
          tenantId,
          organizationId: version.organizationId,
          studentId,
          academicYearId: dto.academicYearId,
          termId: dto.termId ?? null,
          policyId: version.policyId,
          draftId,
        },
        charged,
      );
      if (check.refusal || check.billed.length > 0) {
        const names = check.billed.length ? `: ${check.billed.join(', ')}` : '';
        throw new BadRequestException(
          `${check.refusal ?? 'existing_obligation'}${names}`,
        );
      }
    };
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
          version.id,
          userId,
          refuseBilled(studentId),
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
      // The frozen version id rides on the invoice row; the database trigger
      // invoices_fee_policy_version_published refuses a draft version.
      const invoiceData: CreateInvoiceWithItemsDto & {
        fee_policy_version_id: string;
      } = {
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
        fee_policy_version_id: version.id,
      };
      const invoice = await invoices.create(userId, invoiceData, {
        authorizedRoleRows: args.authorizedRoleRows,
        capabilityRoles: BULK_INVOICE_ROLES,
        grantScope: args.grantScope,
        currency,
        beforeInsert: async (tx, lockedStudent) => {
          await assertBulkInvoiceApplicabilityLocked(tx, {
            tenantId,
            studentId,
            academicYearId: dto.academicYearId,
            termId: dto.termId,
            structures,
            scope,
            lockedStudent,
          });
          await refuseBilled(studentId)(tx);
        },
        // FR-004: one audit fact per issued invoice, on the insert's own
        // transaction client; opaque ids only (no amount, name or payer).
        afterInsert: (tx, issued) =>
          writeFinanceLegacyAudit(tx, {
            tenantId,
            actorId: userId,
            resourceType: 'Invoice',
            resourceId: issued.id,
            organizationId: issued.organization_id,
            action: 'finance.invoice.bulk_issued',
          }),
      });
      if (isTerminalBulkInvoice(invoice)) {
        throw new BadRequestException('Terminal invoice is not a replay');
      }
      created += 1;
    } catch (error) {
      if (error instanceof FeeAuthorityLost) throw error;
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
