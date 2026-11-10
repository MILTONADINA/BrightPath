import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import { IssueFeePolicyInvoicesDto } from './dto/fee-policy-invoice.dto';
import { createIssuedInvoice } from './fee-policy-invoice-create.helper';
import {
  issueDueDate,
  readFrozenFeeLines,
} from './fee-policy-invoice-issue.helper';
import {
  resolveSectionTargets,
  resolveSingleStudentTarget,
} from './fee-policy-invoice-targets.helper';
import { feePolicyWriteScopeWhere } from './fee-policy-scope.helper';

/**
 * BP-FEE-INVOICE-ISSUE-001 / INV-MONEY-019: invoices are issued only from a
 * PUBLISHED fee policy version. Each invoice line copies the frozen line
 * (name, amount) and pins the version id, so later policy revisions never
 * change an issued invoice.
 */
@Injectable()
export class FeePolicyInvoiceIssueService {
  constructor(private readonly prisma: PrismaService) {}

  async issue(
    userId: string,
    versionId: string,
    dto: IssueFeePolicyInvoicesDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const single = dto.student_id !== undefined;
    if (single === (dto.class_section_id !== undefined)) {
      throw new ConflictException(
        'Set exactly one target: student_id or class_section_id',
      );
    }
    try {
      return await this.prisma.$transaction(
        (tx) =>
          this.issueInTransaction(tx, userId, versionId, dto, scope, tenantId),
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          timeout: 20_000,
        },
      );
    } catch (error) {
      // Two overlapping issues for one target: the loser aborts (P2034) or
      // hits a unique clash (P2002). The retry sees the winner's invoices.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      ) {
        throw new ConflictException(
          'These invoices are already being issued; retry with the same idempotency key',
        );
      }
      throw error;
    }
  }

  private async issueInTransaction(
    tx: Prisma.TransactionClient,
    userId: string,
    versionId: string,
    dto: IssueFeePolicyInvoicesDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const version = await tx.fee_policy_versions.findFirst({
      where: {
        id: versionId,
        tenant_id: tenantId,
        ...feePolicyWriteScopeWhere(scope),
      },
    });
    if (!version) throw new NotFoundException('Fee policy version not found');
    if (version.status !== 'published') {
      throw new ConflictException(
        'Invoices can only be issued from a published fee policy version',
      );
    }
    if (!version.currency || !version.due_rule || version.due_offset === null) {
      throw new ConflictException('Fee policy version is incomplete');
    }
    const lines = readFrozenFeeLines(version.lines);
    const targets =
      dto.student_id !== undefined
        ? await resolveSingleStudentTarget(
            tx,
            tenantId,
            scope,
            version,
            dto.student_id,
          )
        : await resolveSectionTargets(
            tx,
            tenantId,
            scope,
            version,
            dto.class_section_id as string,
          );

    const issueDate = await resolveTenantLocalDate(tx, tenantId);
    const dueDate = issueDueDate(
      version.due_rule,
      version.due_offset,
      issueDate,
    );
    const issued: Array<{
      invoice_id: string;
      student_id: string;
      invoice_number: string;
      due_date: string;
      total_amount: string;
    }> = [];
    const skipped = [...targets.skipped];
    for (const target of targets.eligible) {
      const existing = await tx.invoices.findFirst({
        where: {
          tenant_id: tenantId,
          student_id: target.student_id,
          fee_policy_version_id: version.id,
          deleted_at: null,
          status: { not: 'cancelled' },
        },
        select: { id: true },
      });
      if (existing) {
        if (dto.student_id !== undefined) {
          throw new ConflictException(
            'This student already has an invoice from this fee policy version',
          );
        }
        skipped.push({
          student_id: target.student_id,
          reason: 'already_issued',
        });
        continue;
      }
      issued.push(
        await createIssuedInvoice(tx, {
          userId,
          tenantId,
          versionId: version.id,
          academicYearId: version.academic_year_id,
          currency: version.currency,
          issueDate,
          dueDate,
          lines,
          target,
        }),
      );
    }
    return { fee_policy_version_id: version.id, issued, skipped };
  }
}
