import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import type { Prisma } from '@prisma/client';
import { eligibleEnrolment } from './identifier-eligibility.helper';
import { beforeEffect, requireTertiaryDuty } from './tertiary-authority.helper';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueViolation } from '../attendance/attendance-intent.helper';
import { TertiaryAllocateIdentifierDto } from './dto/tertiary-enrolment.dto';
import {
  admissionIdentifierAllowed,
  formatAdmissionIdentifier,
  schoolLocalYear,
} from './tertiary-identifier.helper';
import {
  auditTertiary,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import { isAdmissionNumberFormat } from './tertiary-policy-narrow.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const IDENTIFIER_SELECT = {
  id: true,
  enrolment_id: true,
  format_version: true,
  sequence_value: true,
  admission_number: true,
} as const;

function view(
  row: {
    enrolment_id: string;
    format_version: string;
    admission_number: string;
  },
  replayed: boolean,
) {
  return {
    enrolment_id: row.enrolment_id,
    format_version: row.format_version,
    admission_number: row.admission_number,
    replayed,
  };
}

/**
 * Admission identifier allocation (FR-007, US-84.6): server-side, atomic,
 * only AFTER the exact enrolment committed, in the approved versioned format
 * and per (school, format version). Replay returns the same identifier. The
 * counter increment and the identifier row commit together, so a failed
 * attempt leaves no gap.
 */
@Injectable()
export class TertiaryIdentifierService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async allocateFor(
    actor: TertiaryActor,
    enrolmentId: string,
    dto: TertiaryAllocateIdentifierDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    return this.allocate(ctx, enrolmentId, dto.intent_id);
  }

  async allocate(ctx: TertiaryCtx, enrolmentId: string, intentId: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await requireTertiaryDuty(tx, ctx, 'tertiary.enrolment.create');
        const enrolment = await eligibleEnrolment(tx, ctx, enrolmentId);
        const existing = await this.find(tx, ctx, enrolmentId);
        if (existing) return view(existing, true);
        const policies = await requireTransitionPolicies(
          { prisma: tx, audit: this.audit },
          ctx,
          'enrolment.identifier',
        );
        const format = policies.admission_number_format.body;
        if (
          !isAdmissionNumberFormat(format) ||
          !admissionIdentifierAllowed(enrolment, format)
        ) {
          throw beforeEffect(
            new DomainException(
              ErrorCode.TERTIARY_POLICY_INVALID,
              'The admission number format policy is not usable',
              { policy: 'admission_number_format' },
            ),
          );
        }
        const formatVersion = `v${policies.admission_number_format.version_no}`;
        const year = schoolLocalYear(
          tertiaryClock.now(),
          await resolveTenantTimezone(tx, ctx.tenantId),
        );
        const sequenceId = await this.ensureSequence(tx, ctx, formatVersion);
        const bumped = await tx.tertiary_admission_sequences.update({
          where: { id: sequenceId, ...scopeWhere(ctx) },
          data: { next_value: { increment: 1 } },
          select: { next_value: true },
        });
        const sequence = bumped.next_value - 1;
        const row = await tx.tertiary_admission_identifiers.create({
          data: {
            ...scopeWhere(ctx),
            enrolment_id: enrolmentId,
            format_version: formatVersion,
            sequence_value: sequence,
            admission_number: formatAdmissionIdentifier(format, sequence, year),
            allocated_at: tertiaryClock.now(),
          },
          select: IDENTIFIER_SELECT,
        });
        await auditTertiary(
          this.audit,
          ctx,
          tx,
          'tertiary_admission_identifier',
          row.id,
          {
            intent_id: intentId,
            format_version: formatVersion,
          },
        );
        return view(row, false);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.$transaction(async (tx) => {
        await requireTertiaryDuty(tx, ctx, 'tertiary.enrolment.create');
        await eligibleEnrolment(tx, ctx, enrolmentId);
        return this.find(tx, ctx, enrolmentId);
      });
      if (raced) return view(raced, true);
      throw beforeEffect(
        stateConflict('The admission number changed concurrently; retry'),
      );
    }
  }

  private find(
    tx: Prisma.TransactionClient,
    ctx: TertiaryCtx,
    enrolmentId: string,
  ) {
    return tx.tertiary_admission_identifiers.findFirst({
      where: { enrolment_id: enrolmentId, ...scopeWhere(ctx) },
      select: IDENTIFIER_SELECT,
    });
  }

  /** The (school, format version) counter row, created once; a racing create re-reads. */
  private async ensureSequence(
    tx: Prisma.TransactionClient,
    ctx: TertiaryCtx,
    formatVersion: string,
  ): Promise<string> {
    const where = { ...scopeWhere(ctx), format_version: formatVersion };
    const read = () =>
      tx.tertiary_admission_sequences.findFirst({
        where,
        select: { id: true },
      });
    const found = await read();
    if (found) return found.id;
    try {
      return (
        await tx.tertiary_admission_sequences.create({
          data: { ...where, next_value: 1 },
          select: { id: true },
        })
      ).id;
    } catch (error) {
      const raced = isUniqueViolation(error) ? await read() : null;
      if (!raced) throw error;
      return raced.id;
    }
  }
}
