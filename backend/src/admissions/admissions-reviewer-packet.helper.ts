import {
  AdmissionsReadClient,
  evidenceChangedSinceReview,
  loadApplicationSignals,
} from './admissions-application-query-helper';
import { AdmissionsReviewerPacketDto } from './dto/list-applications.query.dto';

/** Evidence requests and corrections returned in one packet (bounded read). */
export const ADMISSIONS_PACKET_LIST_LIMIT = 50;

/**
 * FR-003 minimum decision packet: the CLOSED field allowlist. A field not named
 * here never leaves the server, whatever a query selected. It names ids, states,
 * versions, approved purpose codes and timestamps only: no contact data, no
 * evidence content or file reference, no free-text reason, no reviewer or
 * respondent identity and no applicant attribute.
 *
 * The spec and BLUEPRINT name no prohibited-proxy catalogue, so the packet infers
 * nothing and adds no derived attribute; widening this list needs a reviewed spec
 * change (open question recorded with the g1 read-model notes).
 */
export const ADMISSIONS_REVIEWER_PACKET_FIELDS = {
  packet: [
    'application_id',
    'organization_id',
    'application_state',
    'application_version',
    'evidence_requests',
    'evidence_items',
    'corrections',
    'latest_review',
    'evidence_changed_since_review',
  ],
  evidence_request: ['id', 'purpose', 'delivery_state', 'created_at'],
  // Receipt and verification stay separate facts (FR-002 / FR-003). No custody
  // path, file ref, content or verifier identity.
  evidence_item: [
    'id',
    'evidence_request_id',
    'purpose',
    'item_version',
    'receipt_state',
    'verification_state',
  ],
  correction: [
    'correction_version',
    'base_version',
    'correction_kind',
    'created_at',
  ],
  review: ['review_state', 'source_versions', 'created_at'],
} as const;

type Row = Record<string, unknown>;

/** Copy only the allowlisted keys; anything else on the row is dropped. */
export function pickAllowlisted<K extends string>(
  row: Row,
  keys: readonly K[],
): Record<K, unknown> {
  const out = {} as Record<K, unknown>;
  for (const key of keys) out[key] = row[key] ?? null;
  return out;
}

/**
 * Builds the packet for one application of one school. Every query predicates
 * tenant_id AND organization_id (FR-018); the caller has already asserted the
 * review capability in that school and loaded the application in scope.
 */
export async function buildReviewerPacket(
  prisma: AdmissionsReadClient,
  tenantId: string,
  organizationId: string,
  application: { id: string; state: string; version: number },
): Promise<AdmissionsReviewerPacketDto> {
  const scope = {
    tenant_id: tenantId,
    organization_id: organizationId,
    application_id: application.id,
  };
  const [requests, items, verifications, corrections, signals] =
    await Promise.all([
      prisma.admission_evidence_requests.findMany({
        where: scope,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: ADMISSIONS_PACKET_LIST_LIMIT,
        select: {
          id: true,
          purpose: true,
          delivery_state: true,
          created_at: true,
        },
      }),
      prisma.admission_evidence_items.findMany({
        where: scope,
        orderBy: [{ item_version: 'desc' }, { id: 'desc' }],
        take: ADMISSIONS_PACKET_LIST_LIMIT,
        select: {
          id: true,
          evidence_request_id: true,
          purpose: true,
          item_version: true,
          receipt_state: true,
        },
      }),
      prisma.admission_evidence_verifications.findMany({
        where: scope,
        orderBy: [{ verification_version: 'desc' }, { id: 'desc' }],
        take: ADMISSIONS_PACKET_LIST_LIMIT,
        select: {
          evidence_item_id: true,
          verification_state: true,
          verification_version: true,
        },
      }),
      prisma.admission_corrections.findMany({
        where: scope,
        orderBy: [{ correction_version: 'desc' }],
        take: ADMISSIONS_PACKET_LIST_LIMIT,
        select: {
          correction_version: true,
          base_version: true,
          correction_kind: true,
          created_at: true,
        },
      }),
      loadApplicationSignals(prisma, tenantId, organizationId, [
        application.id,
      ]),
    ]);
  const s = signals.get(application.id);
  const fields = ADMISSIONS_REVIEWER_PACKET_FIELDS;
  const latestVerification = new Map<string, string>();
  for (const fact of verifications) {
    if (!latestVerification.has(fact.evidence_item_id)) {
      latestVerification.set(fact.evidence_item_id, fact.verification_state);
    }
  }
  const packet = {
    application_id: application.id,
    organization_id: organizationId,
    application_state: application.state,
    application_version: application.version,
    evidence_requests: requests.map((r) =>
      pickAllowlisted(r as Row, fields.evidence_request),
    ),
    evidence_items: items.map((item) =>
      pickAllowlisted(
        {
          ...item,
          // No verification fact means not verified. Receipt never implies it.
          verification_state: latestVerification.get(item.id) ?? null,
        } as Row,
        fields.evidence_item,
      ),
    ),
    corrections: corrections.map((c) =>
      pickAllowlisted(c as Row, fields.correction),
    ),
    latest_review: s?.review
      ? pickAllowlisted(s.review as unknown as Row, fields.review)
      : null,
    evidence_changed_since_review: s ? evidenceChangedSinceReview(s) : null,
  };
  return pickAllowlisted(
    packet,
    fields.packet,
  ) as unknown as AdmissionsReviewerPacketDto;
}
