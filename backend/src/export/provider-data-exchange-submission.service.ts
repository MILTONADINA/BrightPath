import { Injectable } from '@nestjs/common';
import {
  PROVIDER_DATA_EXCHANGE_CAPABILITIES as CAP,
  assertProviderDataExchangeCapability,
} from '../common/capabilities/provider-data-exchange.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDataExchangeSubmitDto } from './dto/provider-data-exchange.dto';
import {
  ExchangeCorrection,
  PROVIDER_DATA_EXCHANGE_PAGE,
  assertSameIntent,
  canonicalJson,
  exchangeRefusal,
  isUniqueViolation,
  sha256Hex,
} from './provider-data-exchange.helper';
import {
  evaluateExchangeSubmission,
  persistExchangeSubmission,
} from './provider-data-exchange-submission.helper';
import {
  SUBMISSION_SELECT,
  SubmissionRow,
  toSubmissionView,
} from './provider-data-exchange-view.helper';

/**
 * US-74.1 / FR-002 / FR-003: a submission is evaluated against the current
 * schema version and effective identifier mappings BEFORE transmission. A
 * refusal is persisted (status `refused`, typed corrections) and answered as a
 * typed error: it is never a success receipt. An admitted submission is
 * `pending`: transmission happens only through a certified connection adapter
 * (none exists in release 1, O-74-3). A correction is a new submission linked
 * to the original, never an overwrite.
 */
@Injectable()
export class ProviderDataExchangeSubmissionService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(
    actorId: string,
    tenantId: string,
    roles: string[],
    dto: ProviderDataExchangeSubmitDto,
  ) {
    assertProviderDataExchangeCapability(roles, CAP.SUBMISSION_CREATE);
    const organizationId = await resolveActorCapabilityOrganizationId(
      this.prisma,
      tenantId,
      actorId,
      roles,
    );
    const digest = sha256Hex(
      canonicalJson({
        connection: dto.connection,
        schema_version: dto.schema_version,
        purpose: dto.purpose,
        corrects_submission_id: dto.corrects_submission_id ?? null,
        records: dto.records,
      }),
    );
    const prior = await this.prisma.exchange_submissions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: dto.intent_id,
      },
      select: SUBMISSION_SELECT,
    });
    if (prior) {
      assertSameIntent(prior.payload_digest, digest);
      return this.answer(prior);
    }
    if (dto.corrects_submission_id) {
      const original = await this.prisma.exchange_submissions.findFirst({
        where: {
          id: dto.corrects_submission_id,
          tenant_id: tenantId,
          organization_id: organizationId,
        },
        select: { id: true },
      });
      if (!original) {
        throw new DomainException(
          ErrorCode.EXCHANGE_SUBMISSION_NOT_FOUND,
          'The submission being corrected was not found',
        );
      }
    }
    const day = await resolveTenantLocalDate(this.prisma, tenantId);
    const verdict = await evaluateExchangeSubmission(
      this.prisma,
      { tenantId, organizationId },
      dto,
      day,
    );
    const row = await persistExchangeSubmission(
      this.prisma,
      { actorId, tenantId, organizationId },
      dto,
      digest,
      verdict,
    ).catch(async (error: unknown) => {
      if (!isUniqueViolation(error)) throw error;
      // A concurrent request with the same intent won the insert: answer its row.
      const winner = await this.prisma.exchange_submissions.findFirstOrThrow({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          intent_id: dto.intent_id,
        },
        select: SUBMISSION_SELECT,
      });
      assertSameIntent(winner.payload_digest, digest);
      return winner;
    });
    return this.answer(row);
  }

  /** A refused submission (first time or replayed) always answers the same typed refusal. */
  private answer(row: SubmissionRow) {
    if (row.status === 'refused') {
      throw exchangeRefusal(
        row.refusal_code as ErrorCode,
        'The exchange was refused before transmission',
        row.id,
        row.corrections as unknown as ExchangeCorrection[],
      );
    }
    return toSubmissionView(row, []);
  }

  /** Receipt chain and typed corrections; another tenant's or school's submission is 404. */
  async get(actorId: string, tenantId: string, roles: string[], id: string) {
    assertProviderDataExchangeCapability(roles, CAP.SUBMISSION_READ);
    const organizationId = await resolveActorCapabilityOrganizationId(
      this.prisma,
      tenantId,
      actorId,
      roles,
    );
    const row = await this.prisma.exchange_submissions.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
      select: SUBMISSION_SELECT,
    });
    if (!row) {
      throw new DomainException(
        ErrorCode.EXCHANGE_SUBMISSION_NOT_FOUND,
        'Submission not found',
      );
    }
    const receipts = await this.prisma.exchange_receipts.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        submission_id: row.id,
      },
      orderBy: { recorded_at: 'asc' },
      take: PROVIDER_DATA_EXCHANGE_PAGE,
    });
    return toSubmissionView(row, receipts);
  }
}
