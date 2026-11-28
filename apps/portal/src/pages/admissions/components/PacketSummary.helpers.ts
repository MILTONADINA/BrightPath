import type { AdmissionsReviewerPacket } from '@/lib/api/admissions-api';

/** Versions a review read, so the review stays tied to the inputs it saw. */
export function packetSourceVersions(packet: AdmissionsReviewerPacket): Record<string, number> {
  const versions: Record<string, number> = { application_version: packet.application_version };
  const latest = packet.corrections.reduce((max, c) => Math.max(max, c.correction_version), 0);
  if (latest > 0) versions.correction_version = latest;
  versions.evidence_request_count = packet.evidence_requests.length;
  return versions;
}
