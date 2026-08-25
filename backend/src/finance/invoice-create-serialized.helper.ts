import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { deriveInvoiceBalance } from '../financial/invoice-balance.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { CreateInvoiceWithItemsDto } from './dto/create-invoice.dto';
import { assertInvoiceFksInTenant } from './invoice-idempotency.helper';
import {
  invoiceCreateLockKey,
  lockInvoiceCreate,
  type InvoiceCreateIdentity,
} from './invoice-create-lock.helper';
import { validateInvoiceCreate } from './invoice-create.guard';
import { deriveInvoiceTotals } from './invoice-totals';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { resolveTenantCalendarDateInput } from '../common/tenant-timezone.util';

const RECENT_REPLAY_WINDOW_MS = 10 * 60 * 1000;

export type InvoiceCreateContext = {
  authorizedRoleRows?: readonly ActorRoleRow[];
  capabilityRoles?: readonly string[];
  /** Server-resolved currency shared by one bulk operation. */
  currency?: string;
};

type ReplayCandidate = {
  id: string;
  student_id: string;
  academic_year_id: string;
  term_id: string | null;
  due_date: Date;
  total_amount: unknown;
  invoiceItems: Array<{
    description: string;
    fee_structure_id: string | null;
    amount: unknown;
    quantity: unknown;
    unit_price: unknown;
  }>;
};

async function findRecentPayloadReplay(
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    studentId: string;
    academicYearId: string;
    termId?: string;
    totalAmount: string;
    dueDate: Date;
    expectedPayloadKey: string;
  },
): Promise<ReplayCandidate | null> {
  // INV-CONC-002: replay eligibility must be evaluated at one operation-time
  // boundary; moving the cutoff per page can age out the marker before insert.
  const recentReplayCutoff = new Date(Date.now() - RECENT_REPLAY_WINDOW_MS);
  let cursor: CreatedAtCursor | null = null;
  // R121-20 / INV-TRUTH-006: candidates stay page-local and the scan returns
  // immediately on the first replay match; it never materialises the sweep.
  for (;;) {
    const candidates = (await tx.invoices.findMany({
      // INV-TRUTH-004: payload identity is narrower than the SQL natural key;
      // exhaust stable pages before treating a replay as genuinely absent.
      where: {
        tenant_id: args.tenantId,
        student_id: args.studentId,
        academic_year_id: args.academicYearId,
        term_id: args.termId ?? null,
        total_amount: args.totalAmount,
        due_date: args.dueDate,
        status: 'pending',
        deleted_at: null,
        created_at: {
          gte: recentReplayCutoff,
        },
      },
      include: { invoiceItems: true },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: 100,
      ...createdAtCursorArgs(cursor),
    })) as ReplayCandidate[];
    const match = candidates.find(
      (candidate) =>
        payloadKey(args.tenantId, candidate) === args.expectedPayloadKey,
    );
    if (match) return match;
    if (candidates.length < 100) return null;
    cursor = { id: candidates[candidates.length - 1].id };
  }
}

function payloadKey(tenantId: string, row: ReplayCandidate): string {
  return invoiceCreateLockKey({
    tenantId,
    studentId: row.student_id,
    academicYearId: row.academic_year_id,
    termId: row.term_id,
    dueDate: row.due_date,
    totalAmount: row.total_amount,
    lines: row.invoiceItems.map((item) => ({
      description: item.description,
      feeStructureId: item.fee_structure_id,
      amount: item.amount,
      quantity: item.quantity,
      unitPrice: item.unit_price,
    })),
  });
}

/** Full /finance invoice create with a DB lock around dedup + insert. */
export async function createFinanceInvoiceSerialized(
  prisma: PrismaService,
  userId: string,
  data: CreateInvoiceWithItemsDto,
  context: InvoiceCreateContext = {},
) {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) {
    throw new DomainException(
      ErrorCode.TENANT_NOT_FOUND,
      'User does not have a tenant assigned',
    );
  }
  const tenantId = user.tenant_id;
  const {
    items,
    academic_year_id,
    student_id,
    client_request_id,
    ...invoiceData
  } = data;
  const student = await prisma.students.findFirst({
    where: { id: student_id, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!student) {
    throw new DomainException(
      ErrorCode.STUDENT_NOT_FOUND,
      'Student not found in your tenant',
    );
  }
  const capabilityRoles = context.capabilityRoles ?? ['admin'];
  const scope = context.authorizedRoleRows?.length
    ? scopeFromRoleRows(context.authorizedRoleRows)
    : await resolveActorCapabilityOrganizationScope(
        prisma,
        tenantId,
        userId,
        capabilityRoles,
      );
  assertScopeCoversOrganization(
    scope,
    student.organization_id,
    'the invoice student school',
  );
  validateInvoiceCreate(items, invoiceData.status);
  const { subtotal, discount_amount, total_amount } = deriveInvoiceTotals(
    items,
    invoiceData.subtotal,
    invoiceData.discount_amount,
    invoiceData.total_amount,
  );
  const currency = (
    context.currency ?? (await resolveTenantCurrency(prisma, tenantId))
  ).toUpperCase();
  const [issueDate, dueDate] = await Promise.all([
    resolveTenantCalendarDateInput(prisma, tenantId, invoiceData.issue_date),
    resolveTenantCalendarDateInput(prisma, tenantId, invoiceData.due_date),
  ]);
  const identity: InvoiceCreateIdentity = {
    tenantId,
    clientRequestId: client_request_id,
    studentId: student_id,
    academicYearId: academic_year_id,
    termId: invoiceData.term_id,
    dueDate,
    totalAmount: total_amount,
    lines: (items ?? []).map((item) => ({
      description: item.description,
      feeStructureId: item.fee_profile_id ?? null,
      amount: item.amount,
      quantity: item.quantity ?? 1,
      unitPrice: item.unit_price ?? item.amount,
    })),
  };
  const expectedPayloadKey = invoiceCreateLockKey({
    ...identity,
    clientRequestId: undefined,
  });

  return prisma.$transaction(async (tx) => {
    await lockInvoiceCreate(tx, identity);
    // INV-CONC-002: lock and revalidate the authoritative student inside the
    // insert transaction. A pre-read alone can race soft deletion and create
    // new debt after the student ceased to be live.
    const lockedStudents = await tx.$queryRaw<
      Array<{ id: string; organization_id: string | null }>
    >(Prisma.sql`
      SELECT id, organization_id
      FROM students
      WHERE id = ${student_id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND deleted_at IS NULL
      FOR UPDATE
    `);
    const lockedStudent = lockedStudents[0];
    if (!lockedStudent) {
      throw new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student is no longer active in your tenant',
      );
    }
    assertScopeCoversOrganization(
      scope,
      lockedStudent.organization_id,
      'the invoice student school',
    );
    await assertInvoiceFksInTenant(
      tx as unknown as PrismaService,
      tenantId,
      academic_year_id,
      invoiceData.term_id,
      items,
      lockedStudent.organization_id,
    );
    let existing: ReplayCandidate | null;
    if (client_request_id) {
      const candidates = (await tx.invoices.findMany({
        where: { id: client_request_id, tenant_id: tenantId },
        include: { invoiceItems: true },
        take: 1,
      })) as ReplayCandidate[];
      existing =
        candidates.find(
          (candidate) => payloadKey(tenantId, candidate) === expectedPayloadKey,
        ) ?? null;
      if (candidates.length > 0 && !existing) {
        throw new ConflictException(
          'client_request_id was already used for a different invoice payload',
        );
      }
    } else {
      existing = await findRecentPayloadReplay(tx, {
        tenantId,
        studentId: student_id,
        academicYearId: academic_year_id,
        termId: invoiceData.term_id,
        totalAmount: total_amount,
        dueDate,
        expectedPayloadKey,
      });
    }
    if (existing) return existing;

    return tx.invoices.create({
      data: {
        ...(client_request_id ? { id: client_request_id } : {}),
        ...invoiceData,
        subtotal,
        discount_amount,
        total_amount,
        currency,
        balance: deriveInvoiceBalance(total_amount),
        issue_date: issueDate,
        due_date: dueDate,
        academic_year_id,
        student_id,
        organization_id: lockedStudent.organization_id,
        created_by: userId,
        tenant_id: tenantId,
        invoiceItems:
          items && Array.isArray(items)
            ? {
                create: items.map((item) => ({
                  tenant_id: tenantId,
                  description: item.description,
                  amount: item.amount,
                  fee_structure_id: item.fee_profile_id,
                  quantity: item.quantity || 1,
                  unit_price: item.unit_price || item.amount,
                })),
              }
            : undefined,
      },
      include: { invoiceItems: true },
    });
  });
}
