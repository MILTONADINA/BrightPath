import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateConductAllegationDto } from '../dto/conduct-allegation.dto';
import { buildIntakeProvenance } from './conduct-intake-provenance.policy';
import { findIntakeLearnerInActorSchool } from './conduct-intake-scope.helper';
import { triageIntake } from './conduct-intake-triage.policy';
import {
  intakeRequestDigest,
  localDateInZone,
  runConductGate,
} from './conduct-intake.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

export const INTENT_REUSED_MESSAGE =
  'intent_id was already used for another request';

/** The reporter-visible intake result. It never echoes the narrative. */
export interface AllegationIntakeResult {
  allegation_id: string;
  learner_status: string;
  triage_status: string;
  manual_response_required: boolean;
  replayed: boolean;
}

type AllegationRow = {
  id: string;
  learner_status: string;
  triage_status: string;
  request_digest: string;
};

function present(
  row: AllegationRow,
  replayed: boolean,
): AllegationIntakeResult {
  return {
    allegation_id: row.id,
    learner_status: row.learner_status,
    triage_status: row.triage_status,
    manual_response_required: row.triage_status === 'emergency_escalation',
    replayed,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-001 / FR-009 / US-60.1: intake creates an ALLEGATION record, never a
 * finding. Replays with the same intent_id and request yield the one stored
 * intake; a different request reusing the intent_id is a conflict.
 */
@Injectable()
export class ConductIntakeService {
  constructor(private readonly prisma: PrismaService) {}

  async recordAllegation(
    tenantId: string,
    actorId: string,
    dto: CreateConductAllegationDto,
  ): Promise<AllegationIntakeResult> {
    // The school leaf is derived from the student row, never from the client.
    // AZ-037: the learner must be in a school where the caller holds a
    // discipline role; another school's learner is the same 404.
    const student = await findIntakeLearnerInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      dto.student_id,
    );
    if (!student) throw new NotFoundException('Student not found');

    const digest = intakeRequestDigest({ ...dto, actor_id: actorId });
    const replay = await this.findReplay(tenantId, dto.intent_id, digest);
    if (replay) return present(replay, true);

    const provenance = runConductGate(() =>
      buildIntakeProvenance({
        reporterUserId: actorId,
        reporterContactPermitted: dto.reporter_contact_permitted,
        narrative: dto.narrative,
        occurredAt: dto.occurred_at,
        reportedAt: dto.reported_at,
        schoolTimeZone: dto.school_time_zone,
        vocabularyVersion: dto.vocabulary_version,
        policyVersion: dto.policy_version,
        label: dto.label ?? null,
        // Intake never holds referral authority; external referral is separate.
        referralAuthorityCurrent: false,
      }),
    );
    const triage = triageIntake({ immediateDanger: dto.immediate_danger });
    const incidentDate = new Date(
      `${localDateInZone(provenance.occurredAtInstant, provenance.schoolTimeZone)}T00:00:00Z`,
    );

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const incident = await tx.behavior_incidents.create({
          data: {
            tenant_id: tenantId,
            student_id: student.id,
            incident_type: dto.incident_type,
            severity: dto.severity,
            incident_date: incidentDate,
            description: provenance.narrative,
            reported_by: actorId,
            status: 'allegation',
          },
        });
        const allegation = await tx.conduct_allegations.create({
          data: {
            tenant_id: tenantId,
            organization_id: student.organization_id,
            student_id: student.id,
            behavior_incident_id: incident.id,
            intent_id: dto.intent_id,
            request_digest: digest,
            learner_status: provenance.learnerStatus,
            narrative: provenance.narrative,
            reporter_user_id: actorId,
            reporter_contact_permitted: provenance.reporterContactPermitted,
            occurred_at_instant: new Date(provenance.occurredAtInstant),
            reported_at_instant: new Date(provenance.reportedAtInstant),
            school_time_zone: provenance.schoolTimeZone,
            vocabulary_version: provenance.vocabularyVersion,
            policy_version: provenance.policyVersion,
            triage_status: triage.triageStatus,
            created_by: actorId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.allegation.recorded',
            resource_type: 'conduct_allegation',
            resource_id: allegation.id,
            school_id: student.organization_id,
            status: 'success',
          },
        });
        return allegation;
      });
      return present(created, false);
    } catch (error) {
      // A concurrent replay with the same intent wins the unique key: return it.
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id, digest);
        if (winner) return present(winner, true);
      }
      throw error;
    }
  }

  private async findReplay(
    tenantId: string,
    intentId: string,
    digest: string,
  ): Promise<AllegationRow | null> {
    const row = await this.prisma.conduct_allegations.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
      select: {
        id: true,
        learner_status: true,
        triage_status: true,
        request_digest: true,
      },
    });
    if (!row) return null;
    if (row.request_digest !== digest) {
      throw new ConflictException(INTENT_REUSED_MESSAGE);
    }
    return row;
  }
}
