import type {
  RoundAssignmentCreateDto,
  RoundAssignmentRevokeDto,
} from './dto/security-governed.dto';
import type {
  RoundAssignmentIssue,
  RoundAssignmentRevocation,
} from './security-round-assignment-lifecycle.helper';

export function issueCommand(
  dto: RoundAssignmentCreateDto,
): RoundAssignmentIssue {
  return {
    id: dto.id,
    roundId: dto.round_id,
    officerId: dto.officer_id,
    windowStart: dto.window_start,
    windowEnd: dto.window_end,
    requiredCheckpoints: dto.required_checkpoints,
    completionRule: {
      requireLocationFix: dto.require_location_fix,
      requireCaptureInWindow: dto.require_capture_in_window,
      allowLate: dto.allow_late,
    },
    reasonReference: dto.reason_reference,
    evidenceReference: dto.evidence_reference,
  };
}

export function revocationCommand(
  assignmentId: string,
  dto: RoundAssignmentRevokeDto,
): RoundAssignmentRevocation {
  return {
    id: dto.id,
    assignmentId,
    reasonReference: dto.reason_reference,
    evidenceReference: dto.evidence_reference,
  };
}
