import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryRecordAttendanceDto } from './dto/tertiary-graduation.dto';
import {
  auditTertiary,
  createIdempotent,
  stateConflict,
  tertiaryClock,
} from './tertiary-db.helper';
import { attendanceAllowed } from './tertiary-graduation-rules.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  tertiaryNotFound,
  type TertiaryActor,
  type TertiaryCtx,
} from './tertiary-scope.helper';

const SELECT = {
  id: true,
  registration_id: true,
  version_no: true,
  status: true,
  checkin_evidence_ref: true,
  supersedes_id: true,
  operator_id: true,
} as const;

function view(
  row: {
    id: string;
    registration_id: string;
    version_no: number;
    status: string;
    supersedes_id: string | null;
  },
  replayed: boolean,
) {
  return {
    id: row.id,
    registration_id: row.registration_id,
    version_no: row.version_no,
    status: row.status,
    supersedes_id: row.supersedes_id,
    replayed,
  };
}

/**
 * Ceremony attendance (FR-015): versioned, append-only, recorded only by a
 * separately authorised operator for a RESERVED participant of THIS ceremony
 * from attributable check-in evidence. Registration alone never marks anyone
 * present. A correction appends a reasoned version by link; it never touches
 * the award or any certificate.
 */
@Injectable()
export class TertiaryCeremonyAttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(
    actor: TertiaryActor,
    ceremonyId: string,
    dto: TertiaryRecordAttendanceDto,
  ) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      dto.organization_id,
    );
    const { row, replayed } = await createIdempotent({
      find: () =>
        this.prisma.tertiary_ceremony_attendance.findFirst({
          where: { ...scopeWhere(ctx), intent_id: dto.intent_id },
          select: SELECT,
        }),
      expected: {
        registration_id: dto.registration_id,
        status: dto.status,
        checkin_evidence_ref: dto.checkin_evidence_ref,
      },
      create: () => this.append(ctx, ceremonyId, dto),
    });
    return view(row, replayed);
  }

  private append(
    ctx: TertiaryCtx,
    ceremonyId: string,
    dto: TertiaryRecordAttendanceDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const ceremony = await tx.tertiary_ceremonies.findFirst({
        where: { id: ceremonyId, ...scopeWhere(ctx) },
        select: { id: true, interval_start: true },
      });
      // A registration of another ceremony or school is indistinguishable from none.
      const registration = ceremony
        ? await tx.tertiary_ceremony_registrations.findFirst({
            where: {
              id: dto.registration_id,
              ceremony_id: ceremonyId,
              ...scopeWhere(ctx),
            },
            select: { id: true, award_id: true, state: true },
          })
        : null;
      if (!ceremony || !registration) throw tertiaryNotFound('Registration');
      const verdict = attendanceAllowed(
        registration,
        dto.checkin_evidence_ref,
        ceremony,
        tertiaryClock.now(),
      );
      if (!verdict.ok) {
        throw verdict.code === 'evidence_required'
          ? new DomainException(
              ErrorCode.TERTIARY_EVIDENCE_REQUIRED,
              'Attendance needs attributable check-in evidence',
            )
          : stateConflict(
              verdict.code === 'not_started'
                ? 'The ceremony has not started'
                : 'This participant is not registered for the ceremony',
            );
      }
      const latest = await tx.tertiary_ceremony_attendance.findFirst({
        where: { registration_id: registration.id, ...scopeWhere(ctx) },
        orderBy: { version_no: 'desc' },
        select: SELECT,
      });
      if (latest && !dto.supersedes_id) {
        // A duplicate of the recorded decision returns it; anything else is a correction.
        if (
          latest.status === dto.status &&
          latest.checkin_evidence_ref === dto.checkin_evidence_ref
        ) {
          return latest;
        }
        throw stateConflict(
          'Attendance exists; a correction must name the latest record',
        );
      }
      if ((latest?.id ?? null) !== (dto.supersedes_id ?? null)) {
        throw stateConflict(
          'A correction must name the latest attendance record',
        );
      }
      if (latest && (dto.correction_reason ?? '').trim() === '') {
        throw new DomainException(
          ErrorCode.TERTIARY_EVIDENCE_REQUIRED,
          'A correction needs a reason',
        );
      }
      const created = await tx.tertiary_ceremony_attendance.create({
        data: {
          ...scopeWhere(ctx),
          registration_id: registration.id,
          ceremony_id: ceremonyId,
          award_id: registration.award_id,
          version_no: (latest?.version_no ?? 0) + 1,
          status: dto.status,
          checkin_evidence_ref: dto.checkin_evidence_ref,
          correction_reason: latest ? (dto.correction_reason ?? null) : null,
          supersedes_id: dto.supersedes_id ?? null,
          operator_id: ctx.actorId,
          intent_id: dto.intent_id,
        },
        select: SELECT,
      });
      await auditTertiary(
        this.audit,
        ctx,
        tx,
        'tertiary_ceremony_attendance',
        created.id,
        {
          version_no: created.version_no,
          status: dto.status,
        },
      );
      return created;
    });
  }
}
