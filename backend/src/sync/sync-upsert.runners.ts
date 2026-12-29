import { Prisma } from '@prisma/client';
import {
  JoinableDbClient,
  SERIALIZABLE_TX,
  isTopLevelDbClient,
  withJoinedTransaction,
} from '../common/joined-transaction.helper';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncPushAttendanceDto } from './dto/sync-push-attendance.dto';
import { SyncPushGradeDto } from './dto/sync-push-grade.dto';
import {
  assertNoConflict,
  assertOwnedInTenant,
  assertGradeRefsOwned,
  isStoredVersion,
  throwSyncConflict,
} from './sync-upsert.helpers';
import { SyncGradeAuthority } from './sync-grade-authority.helper';
import {
  rewritesCommittedMark,
  upsertSyncedAttendanceEntries,
} from './sync-attendance-entries';
import {
  assertAttendanceLeaf,
  resolveMarkableClassLeaf,
} from '../attendance/attendance-leaf-scope.helper';
import {
  assertCanApproveAttendance,
  assertCanApproveAttendanceInSchool,
  assertNotCreatedApproved,
} from '../attendance/attendance-approval-authz.helper';
import {
  createGradeRevivalToken,
  hasValidGradeRevivalToken,
  isStrictGradeReplay,
} from './sync-grade-revival';
import { assertAssessmentsAcceptGradeWrites } from '../grades/grades-assessment-write-lock.helper';
import { gradeReplayEffectMatches } from './sync-grade-replay-equality';
import {
  gradeWithdrawnConflict,
  isGradeWithdrawalRefusal,
} from './sync-grade-withdrawal';
import { ATTENDANCE_RECORD_STATUS } from '../attendance/attendance-record-status';
import { atTimestampVersion } from '../common/timestamp-version';
import { NO_TARGET_ANSWER, SyncTargetAdmitted } from './sync-target-admitted';
import { requireGradeRowOrganizations } from '../grades/grades-row-organization.helper';

export interface SyncUpsertResult {
  success: true;
  id: string;
  server_updated_at: string;
  created: boolean;
}

function result(
  id: string,
  updatedAt: Date,
  created: boolean,
): SyncUpsertResult {
  return {
    success: true,
    id,
    server_updated_at: updatedAt.toISOString(),
    created,
  };
}

function logSync(
  audit: AuditService,
  tenantId: string,
  userId: string,
  action: 'CREATE' | 'UPDATE',
  resourceId: string,
  resourceType: string,
): void {
  audit.log({
    tenantId,
    userId,
    action,
    resourceType,
    resourceId,
    changes: { via: 'offline-sync' },
  });
}

const GRADE_IDENTITY_FIELDS = [
  'student_id',
  'subject_id',
  'assessment_id',
  'class_section_id',
  'term_id',
] as const;

/**
 * A client UUID may never retarget an existing grade to another immutable
 * student/assessment context. The sync upsert first looks up by dto.id for
 * idempotency; without this comparison, an id collision could authorize using
 * the canonical incoming context and then update an unrelated row.
 */
function assertSameGradeIdentity(
  existing: Record<string, unknown>,
  dto: SyncPushGradeDto,
): void {
  const mismatched = GRADE_IDENTITY_FIELDS.filter(
    (field) => existing[field] !== dto[field],
  );
  if (mismatched.length > 0) {
    throw new DomainException(
      ErrorCode.SYNC_CONFLICT,
      'Sync record id belongs to a different grade',
      { server_id: existing.id, fields: mismatched },
    );
  }
}

function assertSameAttendanceIdentity(
  existing: { id: string; class_id: string; date: Date },
  dto: SyncPushAttendanceDto,
): void {
  const incomingDate = new Date(dto.date);
  const mismatched = [
    existing.class_id === dto.class_id ? null : 'class_id',
    existing.date.getTime() === incomingDate.getTime() ? null : 'date',
  ].filter((field): field is string => field !== null);
  if (mismatched.length > 0) {
    throw new DomainException(
      ErrorCode.SYNC_CONFLICT,
      'Sync record id belongs to a different attendance record',
      { server_id: existing.id, fields: mismatched },
    );
  }
}

/** Tenant-scoped, FK-validated, version-CAS upsert of offline attendance.
 *  See SyncUpsertService for the full contract. */
export async function upsertAttendance(
  prisma: JoinableDbClient,
  audit: AuditService,
  dto: SyncPushAttendanceDto,
  userId: string,
  tenantId: string,
  roles?: string[],
  admitted: SyncTargetAdmitted = NO_TARGET_ANSWER,
): Promise<SyncUpsertResult> {
  // INV-AUTHZ-037: only an approver may push status 'approved' (update or create).
  assertCanApproveAttendance(dto.status, roles);
  let parentCreateAttempted = false;
  let parentCreateCompleted = false;
  try {
    return await withJoinedTransaction(
      prisma,
      async (tx) => {
        const attendanceEntries = {
          attendance_entries: {
            select: {
              student_id: true,
              status: true,
              notes: true,
              updated_at: true,
            },
          },
        } as const;
        const existingById = await tx.attendance_records.findFirst({
          where: { id: dto.id, tenant_id: tenantId },
          include: attendanceEntries,
        });
        const existing =
          existingById ??
          (await tx.attendance_records.findFirst({
            where: {
              tenant_id: tenantId,
              class_id: dto.class_id,
              date: new Date(dto.date),
            },
            include: attendanceEntries,
          }));
        const authorizedClassId = existing?.class_id ?? dto.class_id;
        await assertOwnedInTenant(
          prisma,
          'classes',
          authorizedClassId,
          tenantId,
          'Class',
        );
        // Authorize the persisted target, not merely the client-claimed class. A
        // supplied UUID may resolve to another class's record, and that class owns
        // the object-level permission decision.
        // FR-016: the class's school leaf scopes every statement below, and an
        // existing register stamped with another (or no) school is refused.
        const organizationId = await resolveMarkableClassLeaf(
          prisma,
          userId,
          authorizedClassId,
          tenantId,
          roles,
        );
        if (existing) {
          assertAttendanceLeaf(organizationId, existing.organization_id);
        }
        // INV-AUTHZ-037: the approver role must be held in THIS class's school.
        await assertCanApproveAttendanceInSchool(
          prisma,
          tenantId,
          userId,
          authorizedClassId,
          dto.status,
          roles,
        );
        // Admitted for the persisted target: only now may an answer depend on
        // whether the record exists (sync-target-admitted).
        await admitted();
        if (existingById) assertSameAttendanceIdentity(existingById, dto);
        // The per-student marks of an offline submission, written inside this
        // same transaction. The update path writes them BEFORE the status UPDATE
        // (INV-AUTHZ-037): every entry an approving push carries is upserted
        // before the register locks. Entries are merged, never replaced, so
        // marks from earlier pushes for students absent from this one remain.
        // A rolled-back push writes neither the entries nor the status.
        const writeEntries = (id: string) =>
          upsertSyncedAttendanceEntries(
            tx,
            dto.entries ?? [],
            id,
            tenantId,
            organizationId,
            authorizedClassId,
            new Date(dto.date),
          );
        let recordId: string;
        let updatedAt: Date;
        let created: boolean;
        if (existing) {
          // An existing aggregate is never an implicit last-write-wins target.
          // The caller must prove which server version its full-roster snapshot
          // was based on; a fresh create that lost the class/day uniqueness race
          // is surfaced as a conflict with both snapshots retained client-side.
          if (!dto._base_updated_at) throwSyncConflict(existing);
          assertNoConflict(existing.updated_at, dto._base_updated_at, existing);
          const expectedVersion = new Date(dto._base_updated_at);
          const nextVersion = new Date(
            Math.max(Date.now(), expectedVersion.getTime() + 1),
          );
          // An approved register takes no entries. Refused here, as a sync
          // conflict with the server record, before any entry is written.
          if (
            existing.status === 'approved' &&
            (dto.entries ?? []).length > 0
          ) {
            throwSyncConflict(existing);
          }
          // attendance-9: a replay carries no correction reason, so it cannot
          // overwrite an existing mark of a committed register.
          if (rewritesCommittedMark(existing, dto.entries ?? [])) {
            throwSyncConflict(existing);
          }
          await writeEntries(existing.id);
          // An approved register is the official record: the status predicate
          // sits in the UPDATE, so an approval committed after the read (or an
          // approved register the client tries to change) fails with a conflict.
          const [u] = await tx.attendance_records.updateManyAndReturn({
            where: {
              id: existing.id,
              tenant_id: tenantId,
              organization_id: organizationId,
              class_id: authorizedClassId,
              date: existing.date,
              updated_at: atTimestampVersion(expectedVersion),
              status: { not: 'approved' },
            },
            data: {
              status: dto.status ?? existing.status,
              notes: dto.notes ?? existing.notes,
              updated_at: nextVersion,
            },
          });
          if (!u) {
            const latest = await tx.attendance_records.findFirst({
              where: {
                id: existing.id,
                tenant_id: tenantId,
                organization_id: organizationId,
              },
              include: attendanceEntries,
            });
            throwSyncConflict(latest ?? existing);
          }
          recordId = existing.id;
          updatedAt = u.updated_at;
          created = false;
          logSync(
            audit,
            tenantId,
            userId,
            'UPDATE',
            existing.id,
            'AttendanceRecord',
          );
        } else {
          assertNotCreatedApproved(dto.status);
          parentCreateAttempted = true;
          const c = await tx.attendance_records.create({
            data: {
              id: dto.id,
              class_id: dto.class_id,
              date: new Date(dto.date),
              status: dto.status ?? ATTENDANCE_RECORD_STATUS.DRAFT,
              notes: dto.notes ?? null,
              tenant_id: tenantId,
              organization_id: organizationId,
              marked_by: userId,
              marked_at: new Date(),
              updated_at: new Date(),
            },
          });
          parentCreateCompleted = true;
          recordId = c.id;
          updatedAt = c.updated_at;
          created = true;
          logSync(audit, tenantId, userId, 'CREATE', c.id, 'AttendanceRecord');
          await writeEntries(recordId);
        }
        return result(recordId, updatedAt, created);
      },
      SERIALIZABLE_TX,
    );
  } catch (error) {
    // A joined outer transaction is already aborted by the failed INSERT, so no
    // lookup can run on it: the caller retries the whole unit once instead.
    if (
      isTopLevelDbClient(prisma) &&
      parentCreateAttempted &&
      !parentCreateCompleted &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const winner = await prisma.attendance_records.findFirst({
        where: {
          tenant_id: tenantId,
          class_id: dto.class_id,
          date: new Date(dto.date),
        },
        include: {
          attendance_entries: {
            select: {
              student_id: true,
              status: true,
              notes: true,
              updated_at: true,
            },
          },
        },
      });
      if (winner) throwSyncConflict(winner);
      // No same-tenant winner: the client id belongs to another tenant (or a
      // record this caller cannot see). Deny generically, with no foreign
      // record, owner or raw database error (FR-019).
      throw new DomainException(
        ErrorCode.SYNC_CONFLICT,
        'Record id is already in use',
        {},
      );
    }
    throw error;
  }
}

/** Tenant-scoped, FK-validated, idempotent, version-checked upsert of an
 *  offline grade (feature 57 FR-032: never a write over a row without one). */
export async function upsertGrade(
  prisma: JoinableDbClient,
  audit: AuditService,
  dto: SyncPushGradeDto,
  userId: string,
  tenantId: string,
  authority: SyncGradeAuthority,
  admitted: SyncTargetAdmitted = NO_TARGET_ANSWER,
): Promise<SyncUpsertResult> {
  // The direct route's grant comes first (BP-GRADE-DRAFT-001 in the
  // assessment's school), before any target read, so a caller without it
  // learns nothing about the references (sync-grade-authority.helper).
  await authority.assertDraftGrant(dto.assessment_id);
  // Every FK (student, assessment, subject, class-section, term) must belong to
  // the caller's tenant — blocks cross-tenant FK injection from an offline
  // client — canonicalizes the assessment-linked subject/term and per-student
  // section — and returns the assessment's SERVER-AUTHORITATIVE max_marks.
  const { maxMarks } = await assertGradeRefsOwned(prisma, dto, tenantId);
  // Object-level authz must run AFTER canonicalization: legacy Flutter payloads
  // carry assessments.class_section_id (a parent classes.id), but teacher
  // assignments are keyed by the student's real class_sections.id.
  await authority.assertCreatable(dto);
  // The grant, references and assignment narrowing have admitted the caller:
  // only now may an answer depend on whether the grade exists.
  await admitted();
  // Validate against the assessment's REAL max_marks, not the client-supplied
  // dto.max_marks (a client could send a large max_marks to dodge the range
  // check). Mirrors the online assertGradeMarksWithinAssessmentMax.
  if (maxMarks != null && dto.marks_obtained > maxMarks) {
    throw new DomainException(
      ErrorCode.GRADE_OUT_OF_RANGE,
      `Marks obtained (${dto.marks_obtained}) cannot exceed assessment max marks (${maxMarks})`,
      { marks_obtained: dto.marks_obtained, max_marks: maxMarks },
    );
  }
  return withJoinedTransaction(
    prisma,
    async (tx) => {
      const lockedMaxByAssessment = await assertAssessmentsAcceptGradeWrites(
        tx,
        tenantId,
        [
          {
            assessmentId: dto.assessment_id,
            marksObtained: dto.marks_obtained,
            expectedMaxMarks: maxMarks,
          },
        ],
      );
      const lockedMax =
        lockedMaxByAssessment.get(dto.assessment_id) ?? maxMarks;
      // BDB-3/BDB-5: the dedup lookups MUST see soft-deleted rows (no
      // `deleted_at: null` filter). The grades unique index
      // (student_id, subject_id, assessment_id, term_id) is NOT partial, so a
      // soft-deleted tombstone still occupies the slot. Filtering tombstones out
      // would make both lookups miss them and fall through to `create`, hitting
      // P2002 (→ 500 → the offline op self-evicts and the mark is lost). Finding
      // the tombstone lets an explicit `create` intent revive the occupied slot
      // without colliding on the unique index. With no intent, both same-ID and
      // natural-key tombstone hits are strict replays: identical content changes
      // nothing and different content is refused (FR-032).
      const existingById = await tx.grades.findFirst({
        where: { id: dto.id, tenant_id: tenantId },
      });
      const existing =
        existingById ??
        (await tx.grades.findFirst({
          where: {
            tenant_id: tenantId,
            student_id: dto.student_id,
            subject_id: dto.subject_id,
            assessment_id: dto.assessment_id,
            term_id: dto.term_id,
          },
        }));
      const data = {
        marks_obtained: dto.marks_obtained,
        // Store the assessment's SERVER-AUTHORITATIVE max_marks, never the
        // client-supplied dto.max_marks. The grades.percentage column is
        // DB-generated as (marks_obtained / max_marks) * 100 into a Decimal(5,2):
        // a forged smaller max_marks (validated marks <= REAL max still passes,
        // since the range check uses the server value) computes a > 100% (and for
        // a tiny max, > 999.99) percentage that corrupts transcripts/reports and
        // can overflow the column → 500 → the offline op self-evicts and the mark
        // is lost. Mirrors the online teacher.saveGrades / grades-import paths,
        // which persist assessment.max_marks. Falls back to dto.max_marks only
        // when the assessment has a null max (lenient, matches the range check).
        max_marks: lockedMax ?? dto.max_marks,
        letter_grade: dto.letter_grade ?? null,
        // NB: `points` is intentionally NOT in this shared object. On UPDATE it is
        // only applied when EXPLICITLY provided (see below); the CREATE branch
        // sets it unconditionally. SyncPushGradeDto.points is @IsOptional and the
        // Flutter gradeOp builder never emits it, so an offline grade EDIT omits
        // points — writing `points: null` here would silently null a real mark the
        // server holds. Every online update path (grades-upsert / grades-crud)
        // likewise omits points on update to preserve the stored value.
        remarks: dto.remarks ?? null,
      };
      if (existing) {
        assertSameGradeIdentity(existing, dto);

        // A withdrawn grade is refused before any revival capability is issued, so
        // no sync client can be handed a token for it. Object-level authz still
        // runs first, so an unauthorized caller learns nothing new from the 409.
        if (existing.withdrawn_at) {
          await authority.assertUpdatable(existing);
          throw gradeWithdrawnConflict(existing);
        }

        const tombstoneCapability = existing.deleted_at
          ? {
              tenantId,
              userId,
              existingId: existing.id,
              deletedAt: existing.deleted_at,
              updatedAt: existing.updated_at,
              dto,
            }
          : null;
        const revivalAuthorized =
          tombstoneCapability != null &&
          hasValidGradeRevivalToken(tombstoneCapability, dto._tombstone_token);
        const revivalRequested =
          dto._tombstone_token != null ||
          (dto._client_intent != null && dto._client_created_at != null);
        if (
          tombstoneCapability != null &&
          revivalRequested &&
          !revivalAuthorized
        ) {
          // Do not disclose a usable capability until ordinary optimistic and
          // object-level authorization checks pass.
          assertNoConflict(existing.updated_at, dto._base_updated_at, existing);
          await authority.assertUpdatable(existing);
          throw new DomainException(
            ErrorCode.SYNC_CONFLICT,
            'Deleted grade requires explicit revival confirmation',
            {
              server_id: existing.id,
              server_updated_at: existing.updated_at.toISOString(),
              tombstone_token: createGradeRevivalToken(tombstoneCapability),
            },
          );
        }

        // Intent is positive, never inferred from an absent base. Device wall
        // time is diagnostic only; a signed exact-tombstone capability is the
        // sole authority that admits a revival.
        const strictReplay = isStrictGradeReplay({
          deletedAt: existing.deleted_at,
          intent: dto._client_intent,
          baseUpdatedAt: dto._base_updated_at,
          revivalAuthorized,
        });
        if (strictReplay) {
          // A base-bearing tombstone edit still gets ordinary 409 detection, but
          // even a non-stale replay cannot resurrect without positive intent.
          assertNoConflict(existing.updated_at, dto._base_updated_at, existing);
          await authority.assertUpdatable(existing);
          if (
            !gradeReplayEffectMatches(existing, dto, lockedMax ?? dto.max_marks)
          ) {
            // FR-032: a replay writes nothing, so a different effect is never
            // answered as success; answer the server version.
            throwSyncConflict(existing);
          }
          return result(existing.id, existing.updated_at, false);
        }

        assertNoConflict(existing.updated_at, dto._base_updated_at, existing);
        // A LIVE verified/published grade is LOCKED — mirror the online write lock
        // (grades-crud.update / grades-upsert reject a verified target with
        // GRADE_LOCKED). Without this the sync route silently rewrites a published
        // transcript mark (verified_by/verified_at persist). A soft-deleted
        // tombstone is exempt only after explicit intent admits its revival.
        if (existing.verified_at && !existing.deleted_at)
          throw new DomainException(
            ErrorCode.GRADE_LOCKED,
            `Grade ${existing.id} is verified and cannot be modified`,
            { gradeId: existing.id },
          );
        // Object-level authz for UPDATE-by-id: the online PATCH /grades/:id
        // grant and ownership gate (assertCanMutate). The assignment gate above
        // (assertCanImport) is the CREATE/import mirror; on update a
        // non-privileged teacher may only overwrite a grade THEY entered, so a
        // co-teacher on the same (class, subject) cannot clobber it via /sync.
        await authority.assertUpdatable(existing);
        // FR-032: a stored grade changes only against its stored version, or the
        // capability that names a tombstone's exact version. An overwrite
        // intent is not a base. Asked after authorization: the answer carries
        // the stored record.
        if (
          !revivalAuthorized &&
          !isStoredVersion(existing.updated_at, dto._base_updated_at)
        ) {
          throwSyncConflict(existing);
        }
        let u: { updated_at: Date };
        try {
          u = await tx.grades.update({
            where: { id: existing.id, tenant_id: tenantId },
            // Explicit create/overwrite intent resurrects a soft-deleted tombstone
            // (deleted_at:null), mirroring the online GradesUpsertService. No-intent
            // tombstone replays returned above and never reach this update.
            //
            // Only touch `points` when the payload EXPLICITLY carries it — an
            // offline edit that omits points (the common case) must preserve the
            // server-held value, not overwrite it with null.
            data: {
              ...data,
              ...(dto.points !== undefined ? { points: dto.points } : {}),
              deleted_at: null,
              updated_at: new Date(),
            },
          });
        } catch (error) {
          // The grade was withdrawn after the read above. The DB trigger refuses
          // the revival, so report a 409 conflict rather than an internal error.
          if (isGradeWithdrawalRefusal(error)) {
            throw gradeWithdrawnConflict(existing);
          }
          throw error;
        }
        logSync(audit, tenantId, userId, 'UPDATE', existing.id, 'Grade');
        return result(existing.id, u.updated_at, false);
      }
      // BM-079: the school of the section canonicalized above, or no row.
      const schools = await requireGradeRowOrganizations(tx, tenantId, [
        dto.class_section_id,
      ]);
      const c = await tx.grades.create({
        data: {
          id: dto.id,
          tenant_id: tenantId,
          organization_id: schools.get(dto.class_section_id),
          student_id: dto.student_id,
          subject_id: dto.subject_id,
          assessment_id: dto.assessment_id,
          class_section_id: dto.class_section_id,
          term_id: dto.term_id,
          ...data,
          // A genuinely new grade DOES persist points (default null when absent).
          points: dto.points ?? null,
          entered_by: userId,
          entered_at: new Date(),
          updated_at: new Date(),
        },
      });
      logSync(audit, tenantId, userId, 'CREATE', c.id, 'Grade');
      return result(c.id, c.updated_at, true);
    },
    SERIALIZABLE_TX,
  );
}
