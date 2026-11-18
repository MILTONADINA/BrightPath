import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  boundaryCasesComplete,
  CAPTURE_METHOD_EVIDENCE_KINDS,
  methodActivationBlockers,
  TERTIARY_BOUNDARY_CASES,
  type CaptureMethodEvidenceKind,
  type TertiaryBoundaryCase,
} from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  TertiaryRecordBoundaryCaseDto,
  TertiaryRecordCaptureMethodEvidenceDto,
} from './dto/tertiary-activation-evidence.dto';
import {
  auditTertiary,
  replayOrConflict,
  requireTertiaryCapability,
  tertiaryRequestDigest,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';

/**
 * FR-010 / US-86.9 capture-method activation evidence and FR-011 / US-86.10
 * boundary-case records. Both are append-only evidence; the read side answers
 * the exact missing or stale items. A blocked method stays unavailable while
 * the accessible non-biometric path is preserved; nothing here enables an
 * operation (release-profile rows do that, after these checks pass).
 */
@Injectable()
export class TertiaryActivationEvidenceService {
  constructor(private readonly prisma: PrismaService) {}

  recordMethodEvidence(
    actor: TertiaryActor,
    method: string,
    dto: TertiaryRecordCaptureMethodEvidenceDto,
    now = new Date(),
  ) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(
        this.prisma, actor, 'tertiary.attendance.capture_method.evidence.record', now,
      );
      if (new Date(dto.expires_at) <= new Date(dto.measured_at)) {
        throw new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, 'expires_at must follow measured_at');
      }
      const digest = tertiaryRequestDigest({ method, ...dto });
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const replay = replayOrConflict(
        await this.prisma.capture_method_activation_evidence.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { id: true, created_at: true, request_digest: true },
        }),
        digest,
      );
      if (replay) return { id: replay.id, created_at: replay.created_at.toISOString() };
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.capture_method_activation_evidence.create({
          data: {
            ...scope,
            method,
            evidence_kind: dto.evidence_kind,
            measured: dto.measured,
            measurement: dto.measurement as Prisma.InputJsonObject,
            evidence_ref: dto.evidence_ref,
            measured_at: new Date(dto.measured_at),
            expires_at: new Date(dto.expires_at),
            recorded_by: actor.userId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: { id: true, created_at: true },
        });
        await auditTertiary(tx, actor, 'tertiary.capture_method.evidence.record', 'capture_method_activation_evidence', created.id, {
          method,
          evidence_kind: dto.evidence_kind,
          measured: dto.measured,
        });
        return created;
      });
      return { id: row.id, created_at: row.created_at.toISOString() };
    });
  }

  methodActivation(actor: TertiaryActor, method: string, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(
        this.prisma, actor, 'tertiary.attendance.capture_method.evidence.record', now,
      );
      // Latest measured item per kind: one bounded lookup per closed kind.
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const found = await Promise.all(
        CAPTURE_METHOD_EVIDENCE_KINDS.map((kind) =>
          this.prisma.capture_method_activation_evidence.findFirst({
            where: { ...scope, method, evidence_kind: kind, measured: true },
            orderBy: { expires_at: 'desc' },
            select: { evidence_kind: true, measured: true, expires_at: true },
          }),
        ),
      );
      const rows = found.filter((r): r is NonNullable<typeof r> => r !== null);
      const verdict = methodActivationBlockers(
        rows.map((r) => ({
          kind: r.evidence_kind as CaptureMethodEvidenceKind,
          measured: r.measured,
          expiresAt: r.expires_at,
        })),
        now,
      );
      return {
        method,
        activatable: verdict.activatable,
        missing: verdict.missing,
        stale: verdict.stale,
        accessible_path_preserved: verdict.accessiblePathPreserved,
      };
    });
  }

  recordBoundaryCase(actor: TertiaryActor, dto: TertiaryRecordBoundaryCaseDto, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(
        this.prisma, actor, 'tertiary.attendance.boundary_case.record', now,
      );
      const digest = tertiaryRequestDigest(dto);
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const replay = replayOrConflict(
        await this.prisma.boundary_case_records.findFirst({
          where: { ...scope, intent_id: dto.intent_id },
          select: { id: true, created_at: true, request_digest: true },
        }),
        digest,
      );
      if (replay) return { id: replay.id, created_at: replay.created_at.toISOString() };
      const { intent_id, ...fields } = dto;
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.boundary_case_records.create({
          data: { ...scope, ...fields, recorded_by: actor.userId, intent_id, request_digest: digest },
          select: { id: true, created_at: true },
        });
        await auditTertiary(tx, actor, 'tertiary.boundary_case.record', 'boundary_case_record', created.id, {
          operation: dto.operation,
          case_name: dto.case_name,
          passed: dto.passed,
        });
        return created;
      });
      return { id: row.id, created_at: row.created_at.toISOString() };
    });
  }

  boundaryCompleteness(actor: TertiaryActor, operation: string, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapability(
        this.prisma, actor, 'tertiary.attendance.boundary_case.record', now,
      );
      // Latest record per case: one bounded lookup per closed case name.
      const scope = { tenant_id: actor.tenantId, organization_id: actor.organizationId };
      const found = await Promise.all(
        TERTIARY_BOUNDARY_CASES.map((caseName) =>
          this.prisma.boundary_case_records.findFirst({
            where: { ...scope, operation, case_name: caseName },
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            select: {
              case_name: true,
              passed: true,
              expected_result: true,
              safe_signal: true,
              containment: true,
              recovery: true,
              evidence_ref: true,
            },
          }),
        ),
      );
      const rows = found.filter((r): r is NonNullable<typeof r> => r !== null);
      return boundaryCasesComplete(
        operation,
        rows.map((r) => ({
          caseName: r.case_name as TertiaryBoundaryCase,
          passed: r.passed,
          expectedResult: r.expected_result,
          safeSignal: r.safe_signal,
          containment: r.containment,
          recovery: r.recovery,
          evidenceRef: r.evidence_ref,
        })),
      );
    });
  }
}
