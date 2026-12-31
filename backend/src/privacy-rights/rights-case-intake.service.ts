import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import {
  RightsIntakeAcknowledgement,
  intakeAcknowledgement,
  rightsCaseDedupeKey,
  rightsCaseIdentity,
  subjectDigest,
} from './rights-case-policy.helper';
import {
  PrivacyActor,
  auditPrivacy,
  caseScopeWhere,
  filingOrganization,
  intentConflict,
  isUniqueViolation,
  notFound,
  pageLimit,
} from './privacy-rights-scope.helper';
import {
  PrivacyListRightsCasesQueryDto,
  PrivacyOpenRightsCaseDto,
} from './dto/privacy-rights-case.dto';
import { RIGHTS_CASE_VIEW_SELECT } from './rights-case-view.select';
import { resolveSubjectKey } from './rights-subject-key.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

/**
 * Feature 83 FR-012 / FR-014 / US-83.7: identity-opaque rights intake.
 *
 * Every intake answers the same acknowledgement whether the subject exists,
 * belongs to another tenant, or the request duplicates an open case; the
 * claimed identifier is stored only as a digest. The clock is not started
 * here: no jurisdiction clock policy exists until counsel's matrix (LB-08),
 * so deadline_at stays NULL rather than a built-in number of days.
 */
@Injectable()
export class RightsCaseIntakeService {
  constructor(private readonly prisma: PrismaService) {}

  async open(
    actor: PrivacyActor,
    dto: PrivacyOpenRightsCaseDto,
  ): Promise<RightsIntakeAcknowledgement> {
    const organizationId = filingOrganization(actor, dto.organization_id);
    // DEC-ERASURE: key on the subject's profile id when the claim names one.
    const subjectKey = await resolveSubjectKey(
      this.prisma,
      actor.tenantId,
      dto.claimed_subject,
    );
    const dedupeKey = rightsCaseDedupeKey(
      actor.tenantId,
      subjectKey,
      dto.case_type,
    );
    const replay = await this.prisma.rights_cases.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      select: { id: true, dedupe_key: true },
    });
    if (replay) return this.replayed(replay, dedupeKey);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.rights_cases.findMany({
          where: {
            tenant_id: actor.tenantId,
            dedupe_key: dedupeKey,
            status: { not: 'CLOSED' },
          },
          select: { id: true, dedupe_key: true, status: true },
          take: 1,
        });
        const identity = rightsCaseIdentity(
          dedupeKey,
          existing.map((c) => ({
            id: c.id,
            dedupeKey: c.dedupe_key,
            status: c.status as 'RECEIVED',
          })),
        );
        if (identity.action === 'REUSE') {
          await auditPrivacy(
            tx,
            actor,
            'privacy.rights_case.deduplicated',
            'rights_case',
            identity.caseId,
            {
              case_type: dto.case_type,
            },
          );
          return intakeAcknowledgement(identity.caseId);
        }
        const created = await tx.rights_cases.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            case_type: dto.case_type,
            intake_channel: dto.intake_channel,
            requester_authority: 'UNVERIFIED',
            subject_digest: subjectDigest(actor.tenantId, subjectKey),
            dedupe_key: dedupeKey,
            intent_id: dto.intent_id,
            recorded_by: actor.userId,
          },
          select: { id: true },
        });
        await auditPrivacy(
          tx,
          actor,
          'privacy.rights_case.opened',
          'rights_case',
          created.id,
          {
            case_type: dto.case_type,
            intake_channel: dto.intake_channel,
          },
        );
        return intakeAcknowledgement(created.id);
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent intake won the open-case or intent index: converge on it.
      const winner = await this.prisma.rights_cases.findFirst({
        where: {
          tenant_id: actor.tenantId,
          OR: [
            { intent_id: dto.intent_id },
            { dedupe_key: dedupeKey, status: { not: 'CLOSED' } },
          ],
        },
        select: { id: true, dedupe_key: true },
      });
      if (!winner) throw err;
      return this.replayed(winner, dedupeKey);
    }
  }

  private replayed(
    row: { id: string; dedupe_key: string },
    dedupeKey: string,
  ): RightsIntakeAcknowledgement {
    if (row.dedupe_key !== dedupeKey) {
      throw intentConflict();
    }
    return intakeAcknowledgement(row.id);
  }

  async list(actor: PrivacyActor, query: PrivacyListRightsCasesQueryDto) {
    const limit = pageLimit(query.limit);
    const where = {
      ...caseScopeWhere(actor),
      ...(query.status ? { status: query.status } : {}),
      ...(query.case_type ? { case_type: query.case_type } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.rights_cases.findMany({
        where,
        select: RIGHTS_CASE_VIEW_SELECT,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...callerCursorArgs(query.cursor),
      }),
      this.prisma.rights_cases.count({ where }),
    ]);
    return toIdCursorPage(rows, limit, total);
  }

  async get(actor: PrivacyActor, caseId: string) {
    const row = await this.prisma.rights_cases.findFirst({
      where: { id: caseId, ...caseScopeWhere(actor) },
      select: {
        ...RIGHTS_CASE_VIEW_SELECT,
        rights_work_items: {
          select: {
            store: true,
            state: true,
            lawful_exception_ref: true,
            retries: true,
          },
          orderBy: { store: 'asc' },
          take: 20,
        },
        rights_receipts: {
          select: {
            copies: true,
            notice: true,
            appeal_path: true,
            closed_at: true,
          },
        },
      },
    });
    if (!row) throw notFound();
    return row;
  }
}
