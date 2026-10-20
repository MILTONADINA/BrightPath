import { assertSameLeaf } from './work-and-leave-leaf.helper';
import { readWorkLeaveSet } from './work-and-leave-complete-read.helper';
import {
  readCriterionCodes,
  readAssessmentSources,
} from './work-and-leave-json.helper';
import {
  assertNoEmploymentEffect,
  classifyReplay,
  employeeAssessmentView,
  planAssessment,
  requestDigest,
  toDbDate,
  WL_CODES,
} from '../common/graph-work-and-leave-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssessmentAppealDto,
  AssessmentDto,
  AssessmentResponseDto,
  CriteriaDto,
  HR_ROLES,
  MANAGER_ROLES,
  WorkLeaveException,
  type WlActor,
} from './dto/work-and-leave.dto';
import {
  isSelf,
  withoutIntent,
  WlKernel,
  type Subject,
  type Tx,
} from './work-and-leave-kernel.helper';

/**
 * Performance (FR-013, FR-014): published criteria, assessments that record the exact criteria and source versions and commit no employment effect, and the employee response and appeal.
 *
 * Part of the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE). The rules live in
 * common/graph-work-and-leave-policy-helper.ts; this class resolves the
 * caller's scope through the shared kernel, runs each effect in ONE transaction
 * together with its audit fact, and turns refusals into the HTTP contract.
 * Every query predicates tenant_id and the leaf organization_id: Prisma
 * connects as service_role and bypasses RLS.
 */

export class PerformanceAssessmentHelper {
  constructor(
    private readonly prisma: PrismaService,
    private readonly k: WlKernel,
  ) {}

  /** Publish a criteria version (CAS); health data is never a permitted source. */
  async publishCriteria(actor: WlActor, dto: CriteriaDto) {
    await this.k.admit(actor);
    return this.k.run(
      async () => {
        const org = await this.prisma.organizations.findFirst({
          where: { id: dto.organization_id, tenant_id: actor.tenantId },
          select: { id: true },
        });
        if (!org) throw this.k.notFound();
        await this.k.assertManages(actor, org.id, HR_ROLES);
        const scope = { tenant_id: actor.tenantId, organization_id: org.id };
        const digest = requestDigest({ op: 'criteria', ...withoutIntent(dto) });
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.performance_criteria_versions.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
            assertSameLeaf(prior, scope.organization_id);
            if (prior) {
              classifyReplay(prior.request_digest, digest);
              return { id: prior.id, version: prior.version, replayed: true };
            }
            const latest = await tx.performance_criteria_versions.findFirst({
              where: scope,
              orderBy: { version: 'desc' },
              select: { version: true },
            });
            const current = latest?.version ?? 0;
            if (dto.expected_version !== current) {
              throw new WorkLeaveException(
                WL_CODES.CRITERIA_STALE_BASE,
                409,
                'The criteria were republished after you opened them.',
                {
                  expected_version: dto.expected_version,
                  current_version: current,
                },
              );
            }
            const row = await tx.performance_criteria_versions.create({
              data: {
                ...scope,
                version: current + 1,
                effective_from: toDbDate(dto.effective_from),
                criteria: dto.criteria.map((criterion) => ({ ...criterion })),
                permitted_sources: dto.permitted_sources,
                published_by: actor.userId,
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            await this.k.audit(
              tx,
              actor,
              'assessment.criteria.published',
              'performance_criteria_version',
              row.id,
              {
                version: row.version,
              },
            );
            return { id: row.id, version: row.version };
          });
        return this.k.withReplay(attempt, async () => {
          const row = await this.prisma.performance_criteria_versions.findFirst(
            {
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            },
          );
          assertSameLeaf(row, scope.organization_id);
          if (row) classifyReplay(row.request_digest, digest);
          return row
            ? { id: row.id, version: row.version, replayed: true }
            : null;
        });
      },
      {
        stale: [
          WL_CODES.CRITERIA_STALE_BASE,
          'The criteria were republished after you opened them.',
        ],
        check: [
          WL_CODES.SOURCE_FORBIDDEN,
          'That kind of data is never an assessment input.',
        ],
      },
    );
  }

  /**
   * The record's current version for each evidence kind the server can verify
   * in the employee's scope. Every other declared kind has no versioned store in
   * this release: its id and version are only what the caller asserted, so it is
   * returned unverified and recorded as such (the employee sees the mark).
   */
  private async currentSourceVersion(
    tx: Tx,
    tenantId: string,
    subject: Subject,
    source: { kind: string; id: string; version: number },
  ): Promise<{ version: number; verified: boolean }> {
    const scope = {
      tenant_id: tenantId,
      organization_id: subject.organization_id,
      staff_id: subject.id,
    };
    if (source.kind === 'TIMESHEET_VERSION') {
      const row = await tx.timesheet_versions.findFirst({
        where: { ...scope, id: source.id },
        select: { timesheet_id: true, version: true },
      });
      // The row named must be the version the caller says it is.
      if (!row || row.version !== source.version) throw this.k.notFound();
      const head = await tx.timesheets.findFirst({
        where: {
          id: row.timesheet_id,
          tenant_id: scope.tenant_id,
          organization_id: scope.organization_id,
        },
        select: { current_version: true },
      });
      if (!head) throw this.k.notFound();
      return { version: head.current_version, verified: true };
    }
    if (source.kind === 'LEAVE_REQUEST_VERSION') {
      const row = await tx.leave_request_versions.findFirst({
        where: { ...scope, id: source.id },
        select: { leave_request_id: true, version: true },
      });
      if (!row || row.version !== source.version) throw this.k.notFound();
      const head = await tx.staff_leave_requests.findFirst({
        where: {
          id: row.leave_request_id,
          tenant_id: scope.tenant_id,
          organization_id: scope.organization_id,
        },
        select: { version: true },
      });
      if (!head) throw this.k.notFound();
      return { version: head.version, verified: true };
    }
    return { version: source.version, verified: false };
  }

  /** Record (or correct) an assessment: exact criteria and sources, no effect. */
  async recordAssessment(actor: WlActor, dto: AssessmentDto) {
    await this.k.admit(actor);
    return this.k.run(
      async () => {
        const subject = await this.k.subjectOf(actor, dto.staff_id);
        // The assessor's leaf is checked before any replay, criteria or head
        // read, so a manager of another leaf learns nothing about this one.
        const managed = await this.k.leavesOf(actor, MANAGER_ROLES);
        if (!managed.has(subject.organization_id)) throw this.k.notFound();
        if (isSelf(subject, actor.userId)) {
          throw new WorkLeaveException(
            WL_CODES.ASSESSMENT_CONFLICT,
            409,
            'A conflicted assessor cannot record this assessment; assign another assessor.',
          );
        }
        const assessorLeaves = [...managed];
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: subject.organization_id,
        };
        if (dto.expected_version > 0 && !dto.assessment_id) {
          throw new WorkLeaveException(
            WL_CODES.ASSESSMENT_ID_REQUIRED,
            400,
            'Correcting an assessment names it.',
          );
        }
        const digest = requestDigest({
          op: 'assessment',
          ...withoutIntent(dto),
        });
        const attempt = () =>
          this.prisma.$transaction(async (tx) => {
            const prior = await tx.performance_assessment_versions.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
            assertSameLeaf(prior, scope.organization_id);
            if (prior) {
              classifyReplay(prior.request_digest, digest);
              return {
                assessment_id: prior.assessment_id,
                version: prior.version,
                replayed: true,
              };
            }
            const requested = await tx.performance_criteria_versions.findFirst({
              where: { ...scope, version: dto.criteria_version },
            });
            const latest = await tx.performance_criteria_versions.findFirst({
              where: scope,
              orderBy: { version: 'desc' },
              select: { version: true },
            });
            if (!requested || !latest) throw this.k.notFound();
            const head = dto.assessment_id
              ? await tx.performance_assessments.findFirst({
                  where: {
                    ...scope,
                    id: dto.assessment_id,
                    staff_id: dto.staff_id,
                  },
                })
              : null;
            if (dto.assessment_id && !head) throw this.k.notFound();
            const sources = [];
            for (const source of dto.sources) {
              const current = await this.currentSourceVersion(
                tx,
                actor.tenantId,
                subject,
                source,
              );
              sources.push({
                ...source,
                current_version: current.version,
                verified: current.verified,
              });
            }
            const plan = planAssessment({
              subject: {
                staff_id: subject.id,
                user_id: subject.user_id,
                organization_id: subject.organization_id,
              },
              assessor: {
                user_id: actor.userId,
                organization_ids: assessorLeaves,
              },
              purpose: dto.purpose,
              criteria: {
                id: requested.id,
                version: requested.version,
                current_version: latest.version,
                permitted_sources: requested.permitted_sources,
                codes: readCriterionCodes(requested.criteria),
              },
              sources,
              ratings: dto.ratings,
              reasons: dto.reasons,
              expected_version: dto.expected_version,
              current_version: head?.current_version ?? 0,
              corrects_version: dto.corrects_version ?? null,
              declared_conflict: dto.declared_conflict === true,
            });
            // No rating, absence, health datum or model commits a pay, promotion,
            // discipline or termination effect (FR-013): a plan that ever carried
            // one is refused before anything is written.
            assertNoEmploymentEffect(plan.effects);
            let assessmentId: string;
            if (head) {
              await this.k.exactlyOne(
                tx.performance_assessments.updateMany({
                  where: {
                    ...scope,
                    id: head.id,
                    current_version: head.current_version,
                  },
                  data: { current_version: plan.version },
                }),
                WL_CODES.ASSESSMENT_STALE,
                'The assessment changed after you opened it.',
              );
              assessmentId = head.id;
            } else {
              assessmentId = (
                await tx.performance_assessments.create({
                  data: {
                    ...scope,
                    staff_id: subject.id,
                    subject_user_id: subject.user_id,
                    current_version: 1,
                  },
                })
              ).id;
            }
            await tx.performance_assessment_versions.create({
              data: {
                ...scope,
                assessment_id: assessmentId,
                staff_id: subject.id,
                subject_user_id: subject.user_id,
                version: plan.version,
                criteria_version_id: requested.id,
                assessor_user_id: actor.userId,
                purpose: dto.purpose,
                ratings: plan.ratings,
                reasons: plan.reasons,
                source_versions: plan.source_versions,
                conflict_check: plan.conflict_check,
                corrects_version: plan.corrects_version,
                intent_id: dto.intent_id,
                request_digest: digest,
              },
            });
            await this.k.audit(
              tx,
              actor,
              'assessment.recorded',
              'performance_assessment',
              assessmentId,
              {
                version: plan.version,
                criteria_version: plan.criteria_version,
                corrects: plan.corrects_version,
              },
            );
            return {
              assessment_id: assessmentId,
              version: plan.version,
              criteria_version: plan.criteria_version,
              source_versions: plan.source_versions,
              effects: plan.effects,
            };
          });
        return this.k.withReplay(attempt, async () => {
          const row =
            await this.prisma.performance_assessment_versions.findFirst({
              where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
            });
          assertSameLeaf(row, scope.organization_id);
          if (row) classifyReplay(row.request_digest, digest);
          return row
            ? {
                assessment_id: row.assessment_id,
                version: row.version,
                replayed: true,
              }
            : null;
        });
      },
      {
        stale: [
          WL_CODES.ASSESSMENT_STALE,
          'The assessment changed after you opened it.',
        ],
      },
    );
  }

  /**
   * The assessed employee: the recorded subject user, or the staff row's
   * user_id / legacy profile_id (the shared isSelf rule), looked up by tenant.
   */
  private async isSubject(
    actor: WlActor,
    head: { staff_id: string; subject_user_id: string },
  ): Promise<boolean> {
    if (head.subject_user_id === actor.userId) return true;
    const staff = await this.prisma.staff.findFirst({
      where: { id: head.staff_id, tenant_id: actor.tenantId },
      select: {
        id: true,
        organization_id: true,
        user_id: true,
        profile_id: true,
      },
    });
    return staff !== null && isSelf(staff, actor.userId);
  }

  /** The employee (or the assessor) reads the latest version and its responses. */
  async getAssessment(actor: WlActor, assessmentId: string) {
    await this.k.admit(actor);
    return this.k.run(async () => {
      const head = await this.prisma.performance_assessments.findFirst({
        where: { id: assessmentId, tenant_id: actor.tenantId },
      });
      if (!head) throw this.k.notFound();
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: head.organization_id,
      };
      const version =
        await this.prisma.performance_assessment_versions.findFirst({
          where: {
            ...scope,
            assessment_id: head.id,
            version: head.current_version,
          },
        });
      if (!version) throw this.k.notFound();
      // Only the assessed employee or the recorded assessor of the current
      // version reads it, and the assessor only while still holding a manager
      // role on the leaf. Any other manager, and a revoked assessor, is told
      // the assessment does not exist.
      const isSubject = await this.isSubject(actor, head);
      if (!isSubject) {
        if (version.assessor_user_id !== actor.userId) throw this.k.notFound();
        await this.k.assertManages(actor, head.organization_id, MANAGER_ROLES);
      }

      const criteria =
        await this.prisma.performance_criteria_versions.findFirst({
          where: { ...scope, id: version.criteria_version_id },
          select: { id: true, version: true },
        });
      // The version row names its criteria; a missing row is a broken record,
      // never version 0.
      if (!criteria) throw this.k.notFound();
      const view = employeeAssessmentView(
        {
          version: version.version,
          criteria_id: criteria.id,
          criteria_version: criteria.version,
          source_versions: readAssessmentSources(version.source_versions),
          ratings: version.ratings as Record<string, number | string>,
          reasons: version.reasons,
          corrects_version: version.corrects_version,
          conflict_check: { passed: true, checks: [] },
          effects: {
            pay: null,
            promotion: null,
            discipline: null,
            termination: null,
          },
          subject_user_id: version.subject_user_id,
          assessor_user_id: version.assessor_user_id,
        },
        // the policy view compares the viewer with the recorded subject
        isSubject ? version.subject_user_id : actor.userId,
      );
      const responses = await readWorkLeaveSet(
        'assessment responses',
        50,
        (take) =>
          this.prisma.performance_responses.findMany({
            where: { ...scope, assessment_id: head.id },
            select: {
              id: true,
              assessment_version: true,
              kind: true,
              body: true,
              created_at: true,
            },
            orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
            take,
          }),
      );
      return {
        assessment_id: head.id,
        version: version.version,
        purpose: version.purpose,
        ...view,
        conflict_check:
          actor.userId === version.assessor_user_id
            ? version.conflict_check
            : undefined,
        responses,
      };
    });
  }

  /** Only the assessed employee responds, requests an accommodation or appeals. */
  async respondToAssessment(
    actor: WlActor,
    assessmentId: string,
    kind: 'RESPONSE' | 'ACCOMMODATION' | 'APPEAL',
    dto: AssessmentResponseDto | AssessmentAppealDto,
  ) {
    await this.k.admit(actor);
    return this.k.run(async () => {
      const head = await this.prisma.performance_assessments.findFirst({
        where: { id: assessmentId, tenant_id: actor.tenantId },
      });
      if (!head || !(await this.isSubject(actor, head)))
        throw this.k.notFound();
      if (dto.assessment_version > head.current_version)
        throw this.k.notFound();
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: head.organization_id,
      };
      const digest = requestDigest({
        op: 'assessment.respond',
        assessmentId,
        kind,
        ...withoutIntent(dto),
      });
      const attempt = () =>
        this.prisma.$transaction(async (tx) => {
          const prior = await tx.performance_responses.findFirst({
            where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
          });
          assertSameLeaf(prior, scope.organization_id);
          if (prior) {
            classifyReplay(prior.request_digest, digest);
            return { id: prior.id, kind: prior.kind, replayed: true };
          }
          const row = await tx.performance_responses.create({
            data: {
              ...scope,
              assessment_id: head.id,
              assessment_version: dto.assessment_version,
              staff_id: head.staff_id,
              kind,
              body: dto.body,
              created_by: actor.userId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await this.k.audit(
            tx,
            actor,
            kind === 'APPEAL' ? 'assessment.appealed' : 'assessment.responded',
            'performance_assessment',
            head.id,
            { assessment_version: dto.assessment_version, kind },
          );
          return {
            id: row.id,
            kind: row.kind,
            assessment_version: row.assessment_version,
          };
        });
      return this.k.withReplay(attempt, async () => {
        const row = await this.prisma.performance_responses.findFirst({
          where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
        });
        assertSameLeaf(row, scope.organization_id);
        if (row) classifyReplay(row.request_digest, digest);
        return row ? { id: row.id, kind: row.kind, replayed: true } : null;
      });
    });
  }
}
