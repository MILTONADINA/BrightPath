import type { PrismaClient } from '@prisma/client';
import type { TertiaryAttendanceCaptureStoreExtension } from './tertiary-attendance-capture-flow.helper';
import { TertiaryAttendanceEvidenceStore } from './tertiary-attendance-evidence-flow.helper';
import {
  AttendanceNamedApprovers,
  RefusingAttendanceApprovers,
} from './tertiary-attendance-policy.helper';
import { PrismaTertiaryAttendanceBatches } from './tertiary-attendance-prisma-batches.helper';
import { PrismaTertiaryAttendanceDecisions } from './tertiary-attendance-prisma-decisions.helper';
import { PrismaTertiaryAttendanceEvidence } from './tertiary-attendance-prisma-evidence.helper';
import { PrismaTertiaryAttendanceHistory } from './tertiary-attendance-prisma-history.helper';
import { PrismaTertiaryAttendanceNfc } from './tertiary-attendance-prisma-nfc.helper';
import { PrismaTertiaryAttendancePolicies } from './tertiary-attendance-prisma-policy.helper';
import { PrismaTertiaryAttendancePublication } from './tertiary-attendance-prisma-publication.helper';
import { PrismaTertiaryAttendanceReads } from './tertiary-attendance-prisma-reads.helper';
import { PrismaTertiaryAttendanceRoster } from './tertiary-attendance-prisma-roster.helper';
import { PrismaTertiaryAttendanceSignals } from './tertiary-attendance-prisma-signals.helper';
import { PrismaTertiaryAttendanceSources } from './tertiary-attendance-prisma-sources.helper';
import { TertiaryAttendanceStore } from './tertiary-attendance-store.port';

function attendanceParts(
  db: PrismaClient,
  approvers: AttendanceNamedApprovers,
) {
  return {
    batches: new PrismaTertiaryAttendanceBatches(db),
    decisions: new PrismaTertiaryAttendanceDecisions(db),
    evidence: new PrismaTertiaryAttendanceEvidence(db),
    history: new PrismaTertiaryAttendanceHistory(db),
    nfc: new PrismaTertiaryAttendanceNfc(db, approvers),
    policies: new PrismaTertiaryAttendancePolicies(db, approvers),
    publication: new PrismaTertiaryAttendancePublication(db),
    reads: new PrismaTertiaryAttendanceReads(db),
    roster: new PrismaTertiaryAttendanceRoster(db),
    signals: new PrismaTertiaryAttendanceSignals(db),
    sources: new PrismaTertiaryAttendanceSources(db),
  };
}

/** The complete port: every member delegates to one scoped component. */
export class PrismaTertiaryAttendanceStore
  extends TertiaryAttendanceStore
  implements TertiaryAttendanceCaptureStoreExtension
{
  private readonly parts: ReturnType<typeof attendanceParts>;

  constructor(
    db: PrismaClient,
    approvers: AttendanceNamedApprovers = new RefusingAttendanceApprovers(),
  ) {
    super();
    this.parts = attendanceParts(db, approvers);
  }

  isAssignedLecturer(
    ...args: Parameters<TertiaryAttendanceStore['isAssignedLecturer']>
  ) {
    return this.parts.roster.isAssignedLecturer(...args);
  }
  holdsStaffAssignments(
    ...args: Parameters<TertiaryAttendanceStore['holdsStaffAssignments']>
  ) {
    return this.parts.roster.holdsStaffAssignments(...args);
  }
  findBatchByKey(
    ...args: Parameters<TertiaryAttendanceStore['findBatchByKey']>
  ) {
    return this.parts.batches.findBatchByKey(...args);
  }

  currentTimetableVersion(
    ...args: Parameters<TertiaryAttendanceStore['currentTimetableVersion']>
  ) {
    return this.parts.sources.currentTimetableVersion(...args);
  }

  offeringFacts(...args: Parameters<TertiaryAttendanceStore['offeringFacts']>) {
    return this.parts.sources.offeringFacts(...args);
  }

  staffAssignment(
    ...args: Parameters<TertiaryAttendanceStore['staffAssignment']>
  ) {
    return this.parts.batches.staffAssignment(...args);
  }

  createDraftBatch(
    ...args: Parameters<TertiaryAttendanceStore['createDraftBatch']>
  ) {
    return this.parts.batches.createDraftBatch(...args);
  }

  findBatch(...args: Parameters<TertiaryAttendanceStore['findBatch']>) {
    return this.parts.batches.findBatch(...args);
  }

  findPublicationByKey(
    ...args: Parameters<TertiaryAttendanceStore['findPublicationByKey']>
  ) {
    return this.parts.reads.findPublicationByKey(...args);
  }

  publicationVersions(
    ...args: Parameters<TertiaryAttendanceStore['publicationVersions']>
  ) {
    return this.parts.reads.publicationVersions(...args);
  }

  commitPublication(
    ...args: Parameters<TertiaryAttendanceStore['commitPublication']>
  ) {
    return this.parts.publication.commitPublication(...args);
  }

  listPublishedSessions(
    ...args: Parameters<TertiaryAttendanceStore['listPublishedSessions']>
  ) {
    return this.parts.publication.listPublishedSessions(...args);
  }

  sessionHistory(
    ...args: Parameters<TertiaryAttendanceStore['sessionHistory']>
  ) {
    return this.parts.history.sessionHistory(...args);
  }

  sessionTransitionPolicy(
    ...args: Parameters<TertiaryAttendanceStore['sessionTransitionPolicy']>
  ) {
    return this.parts.policies.sessionTransitionPolicy(...args);
  }

  appendSessionVersion(
    ...args: Parameters<TertiaryAttendanceStore['appendSessionVersion']>
  ) {
    return this.parts.history.appendSessionVersion(...args);
  }

  sessionRoster(...args: Parameters<TertiaryAttendanceStore['sessionRoster']>) {
    return this.parts.roster.sessionRoster(...args);
  }

  recordAggregate(
    ...args: Parameters<TertiaryAttendanceStore['recordAggregate']>
  ) {
    return this.parts.reads.recordAggregate(...args);
  }

  commitRecordAggregate(
    ...args: Parameters<TertiaryAttendanceStore['commitRecordAggregate']>
  ) {
    return this.parts.decisions.commitRecordAggregate(...args);
  }

  appendSignal(...args: Parameters<TertiaryAttendanceStore['appendSignal']>) {
    return this.parts.signals.appendSignal(...args);
  }

  qrChallenge(...args: Parameters<TertiaryAttendanceStore['qrChallenge']>) {
    return this.parts.evidence.qrChallenge(...args);
  }

  issueQrChallenge(
    ...args: Parameters<TertiaryAttendanceStore['issueQrChallenge']>
  ) {
    return this.parts.evidence.issueQrChallenge(...args);
  }

  qrLearnerContext(
    ...args: Parameters<TertiaryAttendanceStore['qrLearnerContext']>
  ) {
    return this.parts.roster.qrLearnerContext(...args);
  }

  nfcReader(...args: Parameters<TertiaryAttendanceStore['nfcReader']>) {
    return this.parts.evidence.nfcReader(...args);
  }

  nfcContext(...args: Parameters<TertiaryAttendanceStore['nfcContext']>) {
    return this.parts.roster.nfcContext(...args);
  }

  appendNfcBatch(
    ...args: Parameters<TertiaryAttendanceStore['appendNfcBatch']>
  ) {
    return this.parts.nfc.appendNfcBatch(...args);
  }

  remarkApproval(
    ...args: Parameters<TertiaryAttendanceStore['remarkApproval']>
  ) {
    return this.parts.roster.remarkApproval(...args);
  }

  writeRemark(...args: Parameters<TertiaryAttendanceStore['writeRemark']>) {
    return this.parts.decisions.writeRemark(...args);
  }

  captureSessionFacts(
    ...args: Parameters<
      TertiaryAttendanceCaptureStoreExtension['captureSessionFacts']
    >
  ) {
    return this.parts.decisions.captureSessionFacts(...args);
  }

  commitCaptureRecord(
    ...args: Parameters<
      TertiaryAttendanceCaptureStoreExtension['commitCaptureRecord']
    >
  ) {
    return this.parts.decisions.commitCaptureRecord(...args);
  }

  captureRecord(
    ...args: Parameters<
      TertiaryAttendanceCaptureStoreExtension['captureRecord']
    >
  ) {
    return this.parts.decisions.captureRecord(...args);
  }

  appendCaptureCorrection(
    ...args: Parameters<
      TertiaryAttendanceCaptureStoreExtension['appendCaptureCorrection']
    >
  ) {
    return this.parts.decisions.appendCaptureCorrection(...args);
  }
}

/** The evidence port over the same components. */
export class PrismaTertiaryAttendanceEvidenceStore extends TertiaryAttendanceEvidenceStore {
  private readonly parts: ReturnType<typeof attendanceParts>;

  constructor(
    db: PrismaClient,
    approvers: AttendanceNamedApprovers = new RefusingAttendanceApprovers(),
  ) {
    super();
    this.parts = attendanceParts(db, approvers);
  }

  qrIssueContext(
    ...args: Parameters<TertiaryAttendanceEvidenceStore['qrIssueContext']>
  ) {
    return this.parts.signals.qrIssueContext(...args);
  }

  appendQrResponse(
    ...args: Parameters<TertiaryAttendanceEvidenceStore['appendQrResponse']>
  ) {
    return this.parts.signals.appendQrResponse(...args);
  }

  appendNfcReconciliation(
    ...args: Parameters<
      TertiaryAttendanceEvidenceStore['appendNfcReconciliation']
    >
  ) {
    return this.parts.nfc.appendNfcReconciliation(...args);
  }

  nfcCard(...args: Parameters<TertiaryAttendanceEvidenceStore['nfcCard']>) {
    return this.parts.evidence.nfcCard(...args);
  }

  revokeNfcCard(
    ...args: Parameters<TertiaryAttendanceEvidenceStore['revokeNfcCard']>
  ) {
    return this.parts.nfc.revokeNfcCard(...args);
  }
}
