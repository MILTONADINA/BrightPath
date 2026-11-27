import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type AttemptRow = Prisma.lms_assignment_attemptsGetPayload<object>;
type VersionRow = Prisma.lms_attempt_versionsGetPayload<object>;
type ReceiptRow = Prisma.lms_submission_receiptsGetPayload<object>;
type FactRow = Prisma.lms_lateness_factsGetPayload<object>;

export interface LmsAttemptView {
  id: string;
  assignment_id: string;
  attempt_no: number;
  state: string;
  current_version_no: number;
  assignment_version: number;
  base_version: number;
  policy_version: number;
  created_at: string;
  updated_at: string;
}

/** An attempt version. Submitted content is returned only to the audit reader. */
export interface LmsAttemptVersionView {
  id: string;
  attempt_id: string;
  version_no: number;
  state: string;
  payload_type: string | null;
  text_content: string | null;
  link_url: string | null;
  file_id: string | null;
  reason: string | null;
  created_at: string;
}

export interface LmsReceiptView {
  id: string;
  attempt_version_id: string;
  received_at: string;
  local_value: string;
  tz_name: string;
  tz_calendar_version: string;
  client_captured_at: string | null;
  policy_version: number;
  assignment_version: number;
}

export interface LmsLatenessView {
  id: string;
  receipt_id: string;
  policy_version: number;
  deadline_instant: string;
  extension_version: number;
  is_late: boolean;
  late_by_seconds: number;
  derived_at: string;
}

export interface LmsSubmitView {
  attempt: LmsAttemptView;
  version: LmsAttemptVersionView;
  receipt: LmsReceiptView | null;
  lateness: LmsLatenessView | null;
}

export const mapAttempt = (a: AttemptRow): LmsAttemptView => ({
  id: a.id,
  assignment_id: a.assignment_id,
  attempt_no: a.attempt_no,
  state: a.state,
  current_version_no: a.current_version_no,
  assignment_version: a.assignment_version,
  base_version: a.base_version,
  policy_version: a.policy_version,
  created_at: a.created_at.toISOString(),
  updated_at: a.updated_at.toISOString(),
});

export const mapAttemptVersion = (v: VersionRow): LmsAttemptVersionView => ({
  id: v.id,
  attempt_id: v.attempt_id,
  version_no: v.version_no,
  state: v.state,
  payload_type: v.payload_type ?? null,
  text_content: v.text_content ?? null,
  link_url: v.link_url ?? null,
  file_id: v.file_id ?? null,
  reason: v.reason ?? null,
  created_at: v.created_at.toISOString(),
});

export const mapReceipt = (r: ReceiptRow): LmsReceiptView => ({
  id: r.id,
  attempt_version_id: r.attempt_version_id,
  received_at: r.received_at.toISOString(),
  local_value: r.local_value.toISOString().slice(0, 19),
  tz_name: r.tz_name,
  tz_calendar_version: r.tz_calendar_version,
  client_captured_at: r.client_captured_at?.toISOString() ?? null,
  policy_version: r.policy_version,
  assignment_version: r.assignment_version,
});

export const mapLateness = (f: FactRow): LmsLatenessView => ({
  id: f.id,
  receipt_id: f.receipt_id,
  policy_version: f.policy_version,
  deadline_instant: f.deadline_instant.toISOString(),
  extension_version: f.extension_version,
  is_late: f.is_late,
  late_by_seconds: f.late_by_seconds,
  derived_at: f.derived_at.toISOString(),
});

/**
 * The outcome one attempt version produced: the attempt, the version, and (for a submitted
 * version) its original receipt and lateness fact. A replay re-reads this, so it can never
 * return anything but the first receipt. The learner-facing view omits content echo.
 */
export async function loadSubmitView(
  prisma: PrismaService,
  tenantId: string,
  assignmentId: string,
  versionId: string,
): Promise<LmsSubmitView> {
  const version = await prisma.lms_attempt_versions.findFirstOrThrow({
    where: { id: versionId, tenant_id: tenantId, assignment_id: assignmentId },
  });
  const [attempt, receipt] = await Promise.all([
    prisma.lms_assignment_attempts.findFirstOrThrow({
      where: {
        id: version.attempt_id,
        tenant_id: tenantId,
        assignment_id: assignmentId,
      },
    }),
    prisma.lms_submission_receipts.findFirst({
      where: {
        tenant_id: tenantId,
        assignment_id: assignmentId,
        attempt_version_id: version.id,
      },
    }),
  ]);
  const fact = receipt
    ? await prisma.lms_lateness_facts.findFirst({
        where: {
          tenant_id: tenantId,
          assignment_id: assignmentId,
          receipt_id: receipt.id,
        },
        orderBy: { policy_version: 'asc' },
      })
    : null;
  return {
    attempt: mapAttempt(attempt),
    version: mapAttemptVersion(version),
    receipt: receipt ? mapReceipt(receipt) : null,
    lateness: fact ? mapLateness(fact) : null,
  };
}
