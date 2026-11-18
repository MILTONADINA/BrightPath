import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ActivateGpaRuleDto } from './dto/gpa-rule.dto';
import {
  assertGpaRuleComplete,
  GPA_RULE_REQUIRED_ELEMENTS,
  GpaRuleError,
  type GpaRuleElement,
  type GpaRuleVersion,
} from './gpa-rule-completeness.helper';

/**
 * FR-008 / US-90.4: stores and reads versioned GPA rules. An incomplete rule is
 * refused before it is written and a stored rule that is incomplete is refused
 * on read; neither path fills a missing element with a default.
 */
@Injectable()
export class GpaRuleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async activateRuleVersion(
    tenantId: string,
    userId: string,
    dto: ActivateGpaRuleDto,
  ) {
    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay) return this.assertSameRule(replay, dto.treatments);
    const treatments = pickKnownTreatments(dto.treatments);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.gpa_rule_versions.findFirst({
          where: { tenant_id: tenantId },
          orderBy: { version_no: 'desc' },
          select: { version_no: true },
        });
        const versionNo = (latest?.version_no ?? 0) + 1;
        const rule = requireCompleteRule({ version_no: versionNo, treatments });
        const row = await tx.gpa_rule_versions.create({
          data: {
            tenant_id: tenantId,
            version_no: versionNo,
            intent_id: dto.intent_id,
            treatments: rule.treatments as Prisma.InputJsonObject,
            created_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'GpaRuleVersion',
            resourceId: row.id,
            changes: {
              version_no: versionNo,
              elements: GPA_RULE_REQUIRED_ELEMENTS,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.findByIntent(tenantId, dto.intent_id);
      if (raced) return this.assertSameRule(raced, dto.treatments);
      throw new ConflictException(
        'A concurrent GPA rule activation won the version',
      );
    }
  }

  /** The rule in force. Refuses (422, coded) when none or when it is incomplete. */
  async getCurrentRule(tenantId: string) {
    const row = await this.prisma.gpa_rule_versions.findFirst({
      where: { tenant_id: tenantId },
      orderBy: { version_no: 'desc' },
    });
    return requireCompleteRule(
      row
        ? {
            version_no: row.version_no,
            treatments: asTreatments(row.treatments),
          }
        : null,
    );
  }

  private findByIntent(tenantId: string, intentId: string) {
    return this.prisma.gpa_rule_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private assertSameRule<T extends { treatments: Prisma.JsonValue }>(
    existing: T,
    treatments: Record<string, unknown>,
  ): T {
    const same =
      JSON.stringify(sortKeys(asTreatments(existing.treatments))) ===
      JSON.stringify(sortKeys(treatments));
    if (!same) {
      throw new ConflictException(
        'This intent_id was already used for a different GPA rule',
      );
    }
    return existing;
  }
}

/** Keep only the known elements; an unknown key is refused by name, never stored. */
function pickKnownTreatments(
  input: Record<string, unknown>,
): Partial<Record<GpaRuleElement, unknown>> {
  const known = new Set<string>(GPA_RULE_REQUIRED_ELEMENTS);
  const unknown = Object.keys(input).filter((key) => !known.has(key));
  if (unknown.length > 0) {
    throw new BadRequestException(
      `GPA.RULE.UNKNOWN_ELEMENT: ${unknown.sort().join(', ')}`,
    );
  }
  return input as Partial<Record<GpaRuleElement, unknown>>;
}

/** Map a helper refusal to a coded 422 that names the missing or invalid elements. */
function requireCompleteRule(rule: GpaRuleVersion | null): GpaRuleVersion {
  try {
    return assertGpaRuleComplete(rule);
  } catch (error) {
    if (error instanceof GpaRuleError) {
      const names =
        error.code === 'GPA.RULE.INVALID_VALUE'
          ? { invalid: error.missing }
          : { missing: error.missing };
      throw new UnprocessableEntityException({
        code: error.code,
        message: error.message,
        ...names,
      });
    }
    throw error;
  }
}

function asTreatments(
  value: Prisma.JsonValue,
): Partial<Record<GpaRuleElement, unknown>> {
  return (value ?? {}) as Partial<Record<GpaRuleElement, unknown>>;
}

function sortKeys(input: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).sort(([a], [b]) => a.localeCompare(b)),
  );
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
