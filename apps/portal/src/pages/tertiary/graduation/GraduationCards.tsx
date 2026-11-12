/**
 * Award, clearance, certificate and invitation cards (feature 84, US-84.9,
 * US-84.10). Each card reads its own projection; none derives or shows a
 * combined "graduation status". Certificates show lineage only: the bytes are
 * never listed, and a PDF is offered only as a backend-issued capability link
 * (no such operation is enabled yet, so no download control is rendered).
 */
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";
import { Link as RouterLink } from "react-router-dom";
import { GraduationField, GraduationListCard } from "./GraduationListCard";
import { GraduationStatusChip } from "./GraduationStatusChip";
import { useGraduationList } from "./useGraduationList";
import {
  GRADUATION_PATHS,
  type GraduationAward,
  type GraduationCertificate,
  type GraduationClearance,
  type GraduationInvitation,
} from "./graduation-api";

export function formatGraduationDate(value: string | null, withTime = false): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return withTime ? date.toLocaleString() : date.toLocaleDateString();
}

/** Public verification link: hash plus the issuing tenant and school. */
export function verificationHref(
  hash: string,
  tenantId: string | null,
  organizationId: string | null,
): string {
  const params = new URLSearchParams({
    tenant_id: tenantId ?? "",
    organization_id: organizationId ?? "",
  });
  return `/verify-certificate/${encodeURIComponent(hash)}?${params.toString()}`;
}

const shortId = (id: string | null) => (id ? id.slice(0, 8) : "-");

interface CardProps {
  organizationId: string | null;
}

export function AwardCard({ organizationId }: CardProps) {
  const list = useGraduationList<GraduationAward>(GRADUATION_PATHS.awards, organizationId);
  return (
    <GraduationListCard
      id="graduation-awards"
      title="Awards"
      description="Immutable award versions with the classification they were earned under"
      emptyText="No awards recorded"
      list={list}
      getKey={(row) => row.id}
      renderRow={(row) => (
        <Stack spacing={0.5}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
            <Typography sx={{ fontWeight: 600 }}>{row.award_ref}</Typography>
            <Typography variant="body2" color="text.secondary">
              Learner {row.learner_ref} · version {row.version_no}
            </Typography>
            {row.superseded_by_id && <GraduationStatusChip status="SUPERSEDED" />}
          </Stack>
          <GraduationField label="Awarded on" value={formatGraduationDate(row.awarded_on)} />
          <GraduationField
            label="Classification"
            value={
              row.classification
                ? `${row.classification.class_code} (score ${row.classification.final_score}, scale ${row.classification.scale_version}, rounding ${row.classification.rounding_version})`
                : "Not available"
            }
          />
          {row.supersedes_id && (
            <GraduationField label="Corrects version" value={shortId(row.supersedes_id)} />
          )}
        </Stack>
      )}
    />
  );
}

export function ClearanceCard({ organizationId }: CardProps) {
  const list = useGraduationList<GraduationClearance>(
    GRADUATION_PATHS.clearances,
    organizationId,
  );
  return (
    <GraduationListCard
      id="graduation-clearances"
      title="Clearances"
      description="Debt, library, accommodation and logistics clearance; never changes an earned result"
      emptyText="No clearance records"
      list={list}
      getKey={(row) => row.id}
      renderRow={(row) => (
        <Stack spacing={0.5}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
            <Typography sx={{ fontWeight: 600, textTransform: "capitalize" }}>
              {row.kind.replace(/_/g, " ")}
            </Typography>
            <GraduationStatusChip status={row.status} />
            {row.superseded_by_id && <GraduationStatusChip status="SUPERSEDED" />}
          </Stack>
          <GraduationField label="Learner" value={row.learner_ref} />
          <GraduationField
            label="Recorded"
            value={`${formatGraduationDate(row.recorded_at, true)} (version ${row.version_no})`}
          />
          {row.restriction && (
            <>
              <GraduationField label="Restriction" value={row.restriction.restriction_scope ?? "-"} />
              <GraduationField label="Notice" value={row.restriction.notice_ref ?? "-"} />
              <GraduationField
                label="Appeal until"
                value={formatGraduationDate(row.restriction.appeal_until, true)}
              />
            </>
          )}
        </Stack>
      )}
    />
  );
}

export function CertificateCard({
  organizationId,
  tenantId,
}: CardProps & { tenantId: string | null }) {
  const list = useGraduationList<GraduationCertificate>(
    GRADUATION_PATHS.certificates,
    organizationId,
  );
  return (
    <GraduationListCard
      id="graduation-certificates"
      title="Certificates"
      description="Issued certificate lineage; public validity is checked on the verification page"
      emptyText="No certificates issued"
      list={list}
      getKey={(row) => row.id}
      renderRow={(row) => (
        <Stack spacing={0.5}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
            <Typography sx={{ fontWeight: 600 }}>Award version {row.award_version_no}</Typography>
            <GraduationStatusChip status={row.status} />
          </Stack>
          <GraduationField label="Issuer" value={row.issuer_ref} />
          <GraduationField label="Issued" value={formatGraduationDate(row.issued_at, true)} />
          <GraduationField
            label="Content hash"
            value={
              <Typography component="span" variant="body2" sx={{ fontFamily: "monospace", wordBreak: "break-all" }}>
                {row.content_sha256}
              </Typography>
            }
          />
          {row.revoked_at && (
            <GraduationField
              label="Revoked"
              value={`${formatGraduationDate(row.revoked_at, true)}${row.revocation_reason ? ` - ${row.revocation_reason}` : ""}`}
            />
          )}
          {row.superseded_by_id && (
            <GraduationField label="Replaced by" value={shortId(row.superseded_by_id)} />
          )}
          <Link
            component={RouterLink}
            to={verificationHref(row.content_sha256, tenantId, organizationId)}
            variant="body2"
          >
            Open the public verification page
          </Link>
        </Stack>
      )}
    />
  );
}

export function InvitationCard({ organizationId }: CardProps) {
  const list = useGraduationList<GraduationInvitation>(
    GRADUATION_PATHS.invitations,
    organizationId,
  );
  return (
    <GraduationListCard
      id="graduation-invitations"
      title="Alumni invitations"
      description="Invitation state only; recipient contact details are not shown"
      emptyText="No invitations"
      list={list}
      getKey={(row) => row.id}
      renderRow={(row) => (
        <Stack spacing={0.5}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
            <Typography sx={{ fontWeight: 600 }}>{row.purpose}</Typography>
            <GraduationStatusChip status={row.state} />
          </Stack>
          <GraduationField label="Recipient" value={row.recipient_kind} />
          <GraduationField label="Channel" value={row.channel} />
          <GraduationField label="Expires" value={formatGraduationDate(row.expires_at, true)} />
          <GraduationField label="Last change" value={formatGraduationDate(row.state_changed_at, true)} />
        </Stack>
      )}
    />
  );
}
