import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { excuseOutcomeVisibility } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import {
  TertiaryDecideExcuseDto,
  TertiaryRequestExcuseDto,
} from './dto/tertiary-excuses.dto';
import {
  auditTertiary,
  requireTertiaryCapabilityOpaque,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import { ExcuseReads } from './tertiary-excuse-read.helper';
import { decideExcuse, requestExcuse } from './tertiary-excuse-write.helper';

/**
 * FR-004 / US-86.3: absence excuses with protected health evidence kept in a
 * separate partition. The main row holds only the operational outcome; health
 * evidence is stored quarantined and is readable only through the reviewer
 * capability (every read audited). Decisions are append-only versions and the
 * original session event (feature 85 commit) is never rewritten.
 */
@Injectable()
export class TertiaryExcusesService {
  private readonly reads: ExcuseReads;

  constructor(private readonly prisma: PrismaService) {
    this.reads = new ExcuseReads(prisma);
  }

  request(
    actor: TertiaryActor,
    dto: TertiaryRequestExcuseDto,
    now = new Date(),
  ) {
    return requestExcuse(this.prisma, this.reads, actor, dto, now);
  }

  decide(
    actor: TertiaryActor,
    id: string,
    dto: TertiaryDecideExcuseDto,
    now = new Date(),
  ) {
    return decideExcuse(this.prisma, this.reads, actor, id, dto, now);
  }

  /** Operational outcome only: the ordinary lecturer view. */
  outcome(actor: TertiaryActor, id: string, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(
        this.prisma,
        actor,
        'tertiary.attendance.projection.read',
        now,
      );
      return this.reads.outcome(actor, id);
    });
  }

  /** Restricted evidence: reviewer capability only, any other caller 404; every read audited. */
  evidence(actor: TertiaryActor, id: string, now = new Date()) {
    return withTertiarySchema(async () => {
      await requireTertiaryCapabilityOpaque(
        this.prisma,
        actor,
        'tertiary.attendance.excuse.evidence.review',
        now,
      );
      const view = await this.reads.outcome(actor, id);
      const items = await this.reads.evidenceItems(actor, id);
      await auditTertiary(
        this.prisma,
        actor,
        'tertiary.excuse.evidence.read',
        'attendance_excuse',
        id,
        {
          items: items.length,
        },
      );
      const visible = excuseOutcomeVisibility('HEALTH_EVIDENCE_REVIEWER', {
        outcome: view.outcome as 'REQUESTED' | 'APPROVED' | 'REJECTED',
        denominatorEffect: view.denominator_effect,
        evidence: items,
      });
      return {
        ...view,
        evidence: (visible.evidence ?? []).map((e) => ({
          scan_state: e.scanState,
          reference: e.reference,
        })),
      };
    });
  }
}
