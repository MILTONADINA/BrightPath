/**
 * Feature 31 US-31.8: one person drafts a run's release, another releases it.
 * After the lock, the live grant and second factor are read again; recipients
 * are read again at release. Sending is off: nothing leaves the server.
 */
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeWrite } from '../../../common/errors/before-write.helper';
import { idempotencyFingerprint } from '../../../common/idempotency-fingerprint.helper';
import { PrismaService } from '../../../prisma/prisma.service';
import type {
  ReportCardReleaseDraftDto,
  ReportCardReleaseDto,
} from './report-card-release.dto';
import type { ReleaseAccess } from './report-card-release.guard';
import {
  lockedRun,
  requireLive,
  stale,
  view,
} from './report-card-release.write.helper';
import {
  isGuardianInRun,
  readRecipients,
  readRun,
  type RunScope,
} from './report-card-release.recipients';

export const SENDING_KEY = 'REPORT_CARD_DELIVERY_SENDING';

@Injectable()
export class ReportCardReleaseService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly config: ConfigService = new ConfigService(),
  ) {}

  async draft(access: ReleaseAccess, dto: ReportCardReleaseDraftDto) {
    const scope: RunScope = {
      tenantId: access.tenantId,
      organizationId: access.organizationId,
      termId: dto.term_id,
      classSectionId: dto.class_section_id,
    };
    const digest = idempotencyFingerprint('report-card-release-draft-v1', {
      actorId: access.actorId,
      ...scope,
      version: dto.version,
    });
    return lockedRun(this.prisma, scope, async (tx) => {
      const prior = await beforeWrite(async () => {
        await requireLive(tx, access, scope.organizationId);
        const row = await tx.report_card_releases.findFirst({
          where: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            draft_intent_id: dto.intent_id,
          },
        });
        if (row && row.draft_digest !== digest) throw stale();
        if (!row && (await readRun(tx, scope)).version !== dto.version)
          throw stale();
        return row;
      });
      if (prior) return view(prior);
      const row = await tx.report_card_releases.create({
        data: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          term_id: scope.termId,
          class_section_id: scope.classSectionId,
          version: dto.version,
          drafted_by: access.actorId,
          drafted_at: new Date(),
          draft_intent_id: dto.intent_id,
          draft_digest: digest,
        },
      });
      return view(row);
    });
  }

  async release(access: ReleaseAccess, id: string, dto: ReportCardReleaseDto) {
    const found = await beforeWrite(async () => {
      const row = await this.prisma.report_card_releases.findFirst({
        where: {
          id,
          tenant_id: access.tenantId,
          organization_id: access.organizationId,
        },
      });
      if (!row)
        throw new NotFoundException({ code: 'REPORT_CARD_RUN_NOT_FOUND' });
      // No sender exists; a configuration asking for one is refused, not faked.
      if (this.config.get<string>(SENDING_KEY) === 'on')
        throw new ServiceUnavailableException({
          code: 'REPORT_CARD_SENDER_NOT_CONFIGURED',
        });
      return row;
    });
    const scope: RunScope = {
      tenantId: access.tenantId,
      organizationId: access.organizationId,
      termId: found.term_id,
      classSectionId: found.class_section_id,
    };
    const digest = idempotencyFingerprint('report-card-release-v1', {
      actorId: access.actorId,
      id,
      organizationId: access.organizationId,
      version: dto.version,
    });
    return lockedRun(this.prisma, scope, async (tx) => {
      const step = await beforeWrite(async () => {
        await requireLive(tx, access, scope.organizationId);
        const row = await tx.report_card_releases.findFirst({
          where: {
            id,
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
          },
        });
        if (!row) throw stale();
        if (row.release_intent_id === dto.intent_id) {
          if (row.release_digest !== digest) throw stale();
          return { done: row };
        }
        if (row.state !== 'DRAFT' || row.version !== dto.version) throw stale();
        // AC-31.8-10: one intent, one act. The unique index holds the race.
        const used = await tx.report_card_releases.findFirst({
          where: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            release_intent_id: dto.intent_id,
          },
          select: { id: true },
        });
        if (used) throw stale();
        const newest = await tx.report_card_releases.findFirst({
          where: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            term_id: scope.termId,
            class_section_id: scope.classSectionId,
          },
          orderBy: [{ drafted_at: 'desc' }, { id: 'desc' }],
        });
        if (newest?.id !== row.id) throw stale();
        const run = await readRun(tx, scope);
        if (run.version !== row.version) throw stale();
        if (
          row.drafted_by === access.actorId ||
          (await isGuardianInRun(tx, scope, run.issues, access.actorId))
        )
          throw new ForbiddenException({
            code: 'REPORT_CARD_RELEASE_SECOND_PERSON_REQUIRED',
          });
        const learners = await readRecipients(
          tx,
          scope,
          run.issues,
          new Date(),
        );
        return { learners };
      });
      if (step.done) return view(step.done);
      const updated = await tx.report_card_releases.update({
        where: { id },
        data: {
          state: 'RELEASED',
          released_by: access.actorId,
          released_at: new Date(),
          release_intent_id: dto.intent_id,
          release_digest: digest,
        },
      });
      await tx.report_card_release_outcomes.createMany({
        data: step.learners.map((learner) => ({
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          release_id: id,
          student_id: learner.student_id,
          issue_id: learner.issue_id,
          outcome: learner.reason ? 'NOT_SENT' : 'HELD_SENDING_OFF',
          reason: learner.reason,
          guardian_ids: learner.guardians
            .filter((g) => g.receives)
            .map((g) => g.guardian_id),
        })),
      });
      return view(updated);
    });
  }
}
