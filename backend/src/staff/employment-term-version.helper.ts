import { assertSameLeaf } from './work-and-leave-leaf.helper';
import { readWorkLeaveSet } from './work-and-leave-complete-read.helper';
import type { employment_term_versions } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  bindNoticeToVersion,
  classifyReplay,
  fromDbDate,
  planTermChange,
  requestDigest,
  toDbDate,
  WL_CODES,
  type TermVersionView,
} from '../common/graph-work-and-leave-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  HR_ROLES,
  NoticeAckDto,
  TermVersionDto,
  TermVersionQueryDto,
  WorkLeaveException,
  type Refusals,
  type WlActor,
} from './dto/work-and-leave.dto';
import {
  isSelf,
  withoutIntent,
  WlKernel,
} from './work-and-leave-kernel.helper';

/**
 * Employment terms (FR-001, FR-002): effective-dated versions, compare-and-swap on the base version, linked corrections, and the employee notice bound to the exact version.
 *
 * Part of the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE). The rules live in
 * common/graph-work-and-leave-policy-helper.ts; this class resolves the
 * caller's scope through the shared kernel, runs each effect in ONE transaction
 * together with its audit fact, and turns refusals into the HTTP contract.
 * Every query predicates tenant_id and the leaf organization_id: Prisma
 * connects as service_role and bypasses RLS.
 */

const STALE_TERMS: Refusals = {
  stale: [
    WL_CODES.TERMS_STALE_BASE,
    'The employment terms changed after you opened them.',
  ],
  overlap: [
    WL_CODES.TERMS_OVERLAP,
    'The new terms overlap an effective version.',
  ],
};

export class EmploymentTermVersionHelper {
  constructor(
    private readonly prisma: PrismaService,
    private readonly k: WlKernel,
  ) {}

  private termView(row: {
    id: string;
    version: number;
    effective_from: Date;
    effective_to: Date | null;
    superseded_by_id: string | null;
  }): TermVersionView {
    return {
      id: row.id,
      version: row.version,
      effective_from: fromDbDate(row.effective_from) as string,
      effective_to: fromDbDate(row.effective_to),
      superseded_by_id: row.superseded_by_id,
    };
  }

  private apiTerm(row: employment_term_versions) {
    return {
      id: row.id,
      staff_id: row.staff_id,
      version: row.version,
      effective_from: fromDbDate(row.effective_from),
      effective_to: fromDbDate(row.effective_to),
      schedule_ref: row.schedule_ref,
      location_ref: row.location_ref,
      compensation_ref: row.compensation_ref,
      benefits_ref: row.benefits_ref,
      reason: row.reason,
      prior_version_id: row.prior_version_id,
      corrects_version_id: row.corrects_version_id,
      superseded_by_id: row.superseded_by_id,
      notice_ref: row.notice_ref,
      created_at: row.created_at,
    };
  }

  /** New effective term version: compare-and-swap, linked correction, no overwrite. */
  async createTermVersion(
    actor: WlActor,
    staffId: string,
    dto: TermVersionDto,
  ) {
    await this.k.admit(actor);
    return this.k.run(async () => {
      const subject = await this.k.subjectOf(actor, staffId);
      await this.k.assertManages(actor, subject.organization_id, HR_ROLES);
      // Separation of duties (O-16-2, O-43-1d): nobody changes their own
      // terms, compensation included; a second principal does it.
      if (isSelf(subject, actor.userId)) {
        throw new WorkLeaveException(
          WL_CODES.TERMS_SELF_CHANGE,
          403,
          'Your own terms are changed by another principal.',
        );
      }
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: subject.organization_id,
      };
      const digest = requestDigest({
        op: 'terms',
        staffId,
        ...withoutIntent(dto),
      });
      const byIntent = async () => {
        const row = await this.prisma.employment_term_versions.findFirst({
          where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
        });
        assertSameLeaf(row, scope.organization_id);
        return row;
      };
      const attempt = () =>
        this.prisma.$transaction(async (tx) => {
          const prior = await tx.employment_term_versions.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          assertSameLeaf(prior, scope.organization_id);
          if (prior) {
            classifyReplay(prior.request_digest, digest);
            return { ...this.apiTerm(prior), replayed: true };
          }
          const history = await readWorkLeaveSet(
            'employment term history',
            200,
            (take) =>
              tx.employment_term_versions.findMany({
                where: { ...scope, staff_id: staffId },
                orderBy: { version: 'desc' },
                take,
              }),
          );
          const plan = planTermChange(
            history.map((r) => this.termView(r)),
            {
              expected_version: dto.expected_version,
              effective_from: dto.effective_from,
              effective_to: dto.effective_to,
              corrects_version: dto.corrects_version,
              reason: dto.reason,
            },
          );
          const id = randomUUID();
          if (plan.close_prior) {
            await this.k.exactlyOne(
              tx.employment_term_versions.updateMany({
                where: {
                  ...scope,
                  id: plan.close_prior.id,
                  effective_to: null,
                  superseded_by_id: null,
                },
                data: { effective_to: toDbDate(plan.close_prior.effective_to) },
              }),
              WL_CODES.TERMS_STALE_BASE,
              'The employment terms changed after you opened them.',
            );
          }
          if (plan.supersede) {
            await this.k.exactlyOne(
              tx.employment_term_versions.updateMany({
                where: {
                  ...scope,
                  id: plan.supersede.id,
                  superseded_by_id: null,
                },
                data: { superseded_by_id: id },
              }),
              WL_CODES.TERMS_ALREADY_CORRECTED,
              'That version was already corrected.',
            );
          }
          const row = await tx.employment_term_versions.create({
            data: {
              ...scope,
              id,
              staff_id: staffId,
              version: plan.version,
              effective_from: toDbDate(plan.effective_from),
              effective_to: plan.effective_to
                ? toDbDate(plan.effective_to)
                : null,
              schedule_ref: dto.schedule_ref ?? null,
              location_ref: dto.location_ref ?? null,
              compensation_ref: dto.compensation_ref ?? null,
              benefits_ref: dto.benefits_ref ?? null,
              reason: dto.reason,
              prior_version_id: plan.prior_version_id,
              corrects_version_id: plan.corrects_version_id,
              notice_ref: dto.notice_ref ?? null,
              created_by: actor.userId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await this.k.audit(
            tx,
            actor,
            'employment.terms.versioned',
            'employment_term_version',
            row.id,
            {
              version: row.version,
              staff_id: staffId,
              corrects: plan.corrects_version_id,
            },
          );
          return this.apiTerm(row);
        });
      return this.k.withReplay(attempt, async () => {
        const row = await byIntent();
        if (row) classifyReplay(row.request_digest, digest);
        return row ? { ...this.apiTerm(row), replayed: true } : null;
      });
    }, STALE_TERMS);
  }

  /** Readable history: the employee sees their own terms, HR any in scope. */
  async listTermVersions(
    actor: WlActor,
    staffId: string,
    query: TermVersionQueryDto,
  ) {
    await this.k.admit(actor);
    return this.k.run(async () => {
      const subject = await this.k.subjectOf(actor, staffId);
      await this.k.assertSelfOrManages(actor, subject, HR_ROLES);
      const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
      const rows = await this.prisma.employment_term_versions.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
          staff_id: staffId,
          ...(query.after_version
            ? { version: { lt: query.after_version } }
            : {}),
        },
        orderBy: { version: 'desc' },
        take: limit + 1,
      });
      const page = rows.slice(0, limit);
      return {
        data: page.map((r) => this.apiTerm(r)),
        next_after_version:
          rows.length > limit ? page[page.length - 1].version : null,
      };
    });
  }

  /** Bind the employee notice or acceptance to the exact version. */
  async acknowledgeNotice(
    actor: WlActor,
    staffId: string,
    version: number,
    dto: NoticeAckDto,
  ) {
    await this.k.admit(actor);
    return this.k.run(
      async () => {
        const subject = await this.k.subjectOf(actor, staffId);
        const who = await this.k.assertSelfOrManages(actor, subject, HR_ROLES);
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
        };
        const digest = requestDigest({
          op: 'notice',
          staffId,
          version,
          ...withoutIntent(dto),
        });
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.employment_notice_acknowledgements.findFirst(
              {
                where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
              },
            );
            assertSameLeaf(prior, scope.organization_id);
            if (prior) {
              classifyReplay(prior.request_digest, digest);
              return {
                id: prior.id,
                term_version_id: prior.term_version_id,
                kind: prior.kind,
                replayed: true,
              };
            }
            const history = await readWorkLeaveSet(
              'employment term history',
              200,
              (take) =>
                tx.employment_term_versions.findMany({
                  where: { ...scope, staff_id: staffId },
                  orderBy: { version: 'desc' },
                  take,
                }),
            );
            const target = history.find((r) => r.version === version);
            const bound = target
              ? await tx.employment_notice_acknowledgements.findMany({
                  where: { ...scope, term_version_id: target.id },
                  select: { kind: true },
                  take: 5,
                })
              : [];
            const binding = bindNoticeToVersion(
              history.map((r) => this.termView(r)),
              version,
              bound.map((b) => b.kind),
              dto.kind,
            );
            const row = await tx.employment_notice_acknowledgements.create({
              data: {
                ...scope,
                staff_id: staffId,
                term_version_id: binding.term_version_id,
                kind: binding.kind,
                acknowledged_by: actor.userId,
                on_behalf: who === 'MANAGER',
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            await this.k.audit(
              tx,
              actor,
              'employment.notice.acknowledged',
              'employment_term_version',
              binding.term_version_id,
              {
                version,
                kind: binding.kind,
                on_behalf: who === 'MANAGER',
              },
            );
            return {
              id: row.id,
              term_version_id: row.term_version_id,
              kind: row.kind,
            };
          });
        return this.k.withReplay(attempt, async () => {
          const prior =
            await this.prisma.employment_notice_acknowledgements.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
          assertSameLeaf(prior, scope.organization_id);
          if (!prior) return null;
          classifyReplay(prior.request_digest, digest);
          return {
            id: prior.id,
            term_version_id: prior.term_version_id,
            kind: prior.kind,
            replayed: true,
          };
        });
      },
      {
        stale: [
          WL_CODES.NOTICE_ALREADY_BOUND,
          'This version already carries that notice.',
        ],
      },
    );
  }
}
