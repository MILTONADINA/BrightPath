import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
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
import { recheckTertiaryCapability } from './tertiary-grant-recheck.helper';

/** FR-010 / US-86.9 append-only capture-method evidence write (TertiaryActivationEvidenceService). */
export function writeMethodEvidence(
  prisma: PrismaService,
  actor: TertiaryActor,
  method: string,
  dto: TertiaryRecordCaptureMethodEvidenceDto,
  now: Date,
) {
  return withTertiarySchema(async () => {
    await requireTertiaryCapability(
      prisma,
      actor,
      'tertiary.attendance.capture_method.evidence.record',
      now,
    );
    if (new Date(dto.expires_at) <= new Date(dto.measured_at)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'expires_at must follow measured_at',
      );
    }
    const digest = tertiaryRequestDigest({ method, ...dto });
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    const replay = replayOrConflict(
      await prisma.capture_method_activation_evidence.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
        select: { id: true, created_at: true, request_digest: true },
      }),
      digest,
    );
    if (replay)
      return { id: replay.id, created_at: replay.created_at.toISOString() };
    const row = await prisma.$transaction(async (tx) => {
      await recheckTertiaryCapability(
        tx,
        actor,
        'tertiary.attendance.capture_method.evidence.record',
      );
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
      await auditTertiary(
        tx,
        actor,
        'tertiary.capture_method.evidence.record',
        'capture_method_activation_evidence',
        created.id,
        {
          method,
          evidence_kind: dto.evidence_kind,
          measured: dto.measured,
        },
      );
      return created;
    });
    return { id: row.id, created_at: row.created_at.toISOString() };
  });
}

/** FR-011 / US-86.10 append-only boundary-case record write (TertiaryActivationEvidenceService). */
export function writeBoundaryCase(
  prisma: PrismaService,
  actor: TertiaryActor,
  dto: TertiaryRecordBoundaryCaseDto,
  now: Date,
) {
  return withTertiarySchema(async () => {
    await requireTertiaryCapability(
      prisma,
      actor,
      'tertiary.attendance.boundary_case.record',
      now,
    );
    const digest = tertiaryRequestDigest(dto);
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    const replay = replayOrConflict(
      await prisma.boundary_case_records.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
        select: { id: true, created_at: true, request_digest: true },
      }),
      digest,
    );
    if (replay)
      return { id: replay.id, created_at: replay.created_at.toISOString() };
    const { intent_id, ...fields } = dto;
    const row = await prisma.$transaction(async (tx) => {
      await recheckTertiaryCapability(
        tx,
        actor,
        'tertiary.attendance.boundary_case.record',
      );
      const created = await tx.boundary_case_records.create({
        data: {
          ...scope,
          ...fields,
          recorded_by: actor.userId,
          intent_id,
          request_digest: digest,
        },
        select: { id: true, created_at: true },
      });
      await auditTertiary(
        tx,
        actor,
        'tertiary.boundary_case.record',
        'boundary_case_record',
        created.id,
        {
          operation: dto.operation,
          case_name: dto.case_name,
          passed: dto.passed,
        },
      );
      return created;
    });
    return { id: row.id, created_at: row.created_at.toISOString() };
  });
}
