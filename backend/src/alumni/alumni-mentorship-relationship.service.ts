import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniDmScopeService, type AlumniDmScope } from './alumni-dm-scope.service';
import { alumniDmAudit, leafWhere, replayOrCreate } from './alumni-dm-write.helper';
import type {
  AlumniMentorshipCheckInDto,
  AlumniMentorshipComplaintDto,
  AlumniMentorshipExitDto,
} from './dto/alumni-mentorship.dto';

type Who = 'PARTICIPANT' | 'PARTICIPANT_OR_REVIEWER';

/**
 * FR-006 check-ins, complaints and safe exit/reassignment. Evidence rows are
 * append-only (DB trigger) and never carry either party's contact details;
 * responses expose ids and states only.
 */
@Injectable()
export class AlumniMentorshipRelationshipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopes: AlumniDmScopeService,
  ) {}

  async checkIn(scope: AlumniDmScope, id: string, dto: AlumniMentorshipCheckInDto) {
    const rel = await this.authorize(scope, id, 'PARTICIPANT_OR_REVIEWER', ['ACTIVE']);
    return replayOrCreate(
      () => this.prisma.mentorship_check_ins.findFirst({ where: { ...leafWhere(scope), intent_id: dto.intent_id } }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const row = await tx.mentorship_check_ins.create({
            data: {
              ...leafWhere(scope),
              relationship_id: rel.id,
              actor_id: scope.actorId,
              status: dto.status,
              occurred_at: new Date(dto.occurred_at),
              intent_id: dto.intent_id,
            },
          });
          await alumniDmAudit(tx, scope, 'mentorship.check_in.recorded', 'mentorship_check_in', row.id, {
            status: dto.status,
          });
          return row;
        }),
    );
  }

  /** A complaint suspends the relationship and routes to safeguarding. */
  async complain(scope: AlumniDmScope, id: string, dto: AlumniMentorshipComplaintDto) {
    const rel = await this.authorize(scope, id, 'PARTICIPANT', ['ACTIVE', 'SUSPENDED']);
    return replayOrCreate(
      () => this.prisma.mentorship_complaints.findFirst({ where: { ...leafWhere(scope), intent_id: dto.intent_id } }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const row = await tx.mentorship_complaints.create({
            data: {
              ...leafWhere(scope),
              relationship_id: rel.id,
              raised_by: scope.actorId,
              category: dto.category,
              summary: dto.summary,
              intent_id: dto.intent_id,
            },
          });
          await tx.mentorship_relationships.updateMany({
            where: { ...leafWhere(scope), id: rel.id, state: 'ACTIVE' },
            data: { state: 'SUSPENDED', version: { increment: 1 }, updated_at: new Date() },
          });
          await alumniDmAudit(tx, scope, 'mentorship.complaint.raised', 'mentorship_complaint', row.id, {
            category: dto.category,
          });
          return { id: row.id, routed_to: row.routed_to, state: row.state };
        }),
    );
  }

  /** Exit ends the relationship; REASSIGN also reopens the learner request. */
  async exit(scope: AlumniDmScope, id: string, dto: AlumniMentorshipExitDto) {
    const prior = await this.prisma.mentorship_relationship_exits.findFirst({
      where: { ...leafWhere(scope), intent_id: dto.intent_id },
    });
    if (prior) return prior;
    const rel = await this.authorize(scope, id, 'PARTICIPANT_OR_REVIEWER', ['ACTIVE', 'SUSPENDED']);
    return replayOrCreate(
      () => this.prisma.mentorship_relationship_exits.findFirst({ where: { ...leafWhere(scope), intent_id: dto.intent_id } }),
      () =>
        this.prisma.$transaction(async (tx) => {
          const ended = await tx.mentorship_relationships.updateMany({
            where: { ...leafWhere(scope), id: rel.id, version: rel.version },
            data: { state: 'ENDED', version: { increment: 1 }, updated_at: new Date() },
          });
          if (ended.count !== 1) {
            throw new DomainException(ErrorCode.MENTORSHIP_VERSION_CONFLICT, 'The relationship changed.');
          }
          if (dto.mode === 'REASSIGN') {
            await tx.mentorship_requests.updateMany({
              where: { ...leafWhere(scope), id: rel.request_id },
              data: { state: 'OPEN', version: { increment: 1 } },
            });
          }
          const row = await tx.mentorship_relationship_exits.create({
            data: {
              ...leafWhere(scope),
              relationship_id: rel.id,
              actor_id: scope.actorId,
              mode: dto.mode,
              reason_code: dto.reason_code,
              intent_id: dto.intent_id,
            },
          });
          await alumniDmAudit(tx, scope, 'mentorship.relationship.ended', 'mentorship_relationship', rel.id, {
            mode: dto.mode,
          });
          return row;
        }),
    );
  }

  /** Same 404 for out-of-scope, absent and not-a-party; wrong state is 409. */
  private async authorize(scope: AlumniDmScope, id: string, who: Who, states: string[]) {
    const rel = await this.prisma.mentorship_relationships.findFirst({
      where: { ...leafWhere(scope), id },
    });
    const party = !!rel && (rel.mentor_user_id === scope.actorId || rel.mentee_user_id === scope.actorId);
    const reviewer =
      !!rel && !party && who === 'PARTICIPANT_OR_REVIEWER' && (await this.scopes.holds(scope, 'mentorship.review'));
    if (!rel || (!party && !reviewer)) {
      throw new DomainException(ErrorCode.MENTORSHIP_NOT_FOUND, 'Relationship not found.');
    }
    if (!states.includes(rel.state)) {
      throw new DomainException(ErrorCode.MENTORSHIP_RELATIONSHIP_INACTIVE, 'The relationship is not active.');
    }
    return rel;
  }
}
