import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ALLOWED_SANDBOX_ENVIRONMENT,
  PROVIDER_SANDBOX_CASES,
  type SandboxCase,
} from './provider-sandbox-case.helper';

/**
 * Feature 76 FR-012 / US-76.4: run the sandbox matrix in the exact allowed
 * sandbox and record every expected denial and reconciliation independently:
 * one row per case with the expected outcome, the observed outcome and the
 * reason class, under one run id. `real_effect` is false by construction and
 * by a database CHECK; any other environment is refused before a case runs.
 */
@Injectable()
export class ProviderSandboxRecorderService {
  constructor(private readonly prisma: PrismaService) {}

  async runAndRecord(
    tenantId: string,
    actorId: string,
    environment: string,
    cases: readonly SandboxCase[] = PROVIDER_SANDBOX_CASES,
  ) {
    if (environment !== ALLOWED_SANDBOX_ENVIRONMENT) {
      throw new DomainException(
        ErrorCode.WEBHOOK_NOT_ADMITTED,
        'Only the allowed sandbox may run provider cases',
      );
    }
    const runId = randomUUID();
    const rows = cases.map((c) => {
      const observed = c.run();
      return {
        tenant_id: tenantId,
        run_id: runId,
        case_id: c.id,
        environment,
        expected_outcome: c.expected,
        observed_outcome: observed.outcome,
        reason_class: observed.reason,
        matched: observed.outcome === c.expected,
        real_effect: false,
        recorded_by: actorId,
      };
    });
    await this.prisma.provider_sandbox_case_records.createMany({ data: rows });
    return {
      run_id: runId,
      cases: rows.length,
      mismatches: rows.filter((r) => !r.matched).map((r) => r.case_id),
    };
  }

  /** Tenant-scoped keyset page (<= 100) of recorded case results. */
  async list(tenantId: string, limit = 25, cursor?: string) {
    const take = Math.min(Math.max(limit, 1), 100);
    const rows = await this.prisma.provider_sandbox_case_records.findMany({
      where: { tenant_id: tenantId, ...(cursor ? { id: { gt: cursor } } : {}) },
      orderBy: { id: 'asc' },
      take: take + 1,
      select: {
        id: true,
        run_id: true,
        case_id: true,
        environment: true,
        expected_outcome: true,
        observed_outcome: true,
        reason_class: true,
        matched: true,
        real_effect: true,
        recorded_at: true,
      },
    });
    const page = rows.slice(0, take);
    return {
      data: page,
      next_cursor: rows.length > take ? page[page.length - 1].id : null,
    };
  }
}
