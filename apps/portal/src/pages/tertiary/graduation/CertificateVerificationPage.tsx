/**
 * Public-minimum certificate verification (feature 84, FR-012, FR-016,
 * US-84.10). Calls only GET /tertiary/certificates/:hash/verification and
 * shows only what it returns: the verdict, the issuer and the award date.
 * Known and unknown hashes render the same layout; nothing about the learner
 * is shown or requested. One check per visit: no polling, no auto-refresh.
 */
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import { GraduationStatusChip } from "./GraduationStatusChip";
import {
  verifyCertificate,
  type CertificateVerification,
  type CertificateVerificationResult,
} from "./graduation-api";

const EXPLANATIONS: Record<CertificateVerificationResult, string> = {
  valid: "This certificate was issued by the institution below and is current.",
  superseded:
    "This certificate was replaced by a newer version. Ask the holder for the current certificate.",
  revoked: "The issuing institution has revoked this certificate.",
  issuer_revoked: "The issuer's signing authority for this certificate has been revoked.",
  invalid: "This certificate does not match the issuing institution's record.",
  unavailable: "The certificate could not be checked right now. Try again later.",
  not_found: "No certificate matches this link.",
};

function ResultRow({ label, value }: { label: string; value: string }) {
  return (
    <Box component="div" sx={{ display: "flex", gap: 1 }}>
      <Typography component="dt" sx={{ color: "text.secondary", minWidth: 120 }}>
        {label}
      </Typography>
      <Typography component="dd" sx={{ m: 0, fontWeight: 500 }}>
        {value}
      </Typography>
    </Box>
  );
}

function VerificationResult({ verification }: { verification: CertificateVerification }) {
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <Typography component="span">Result:</Typography>
        <GraduationStatusChip status={verification.result} />
      </Stack>
      <Typography>{EXPLANATIONS[verification.result]}</Typography>
      <Box component="dl" sx={{ m: 0, display: "flex", flexDirection: "column", gap: 1 }}>
        <ResultRow label="Issuer" value={verification.issuer_ref ?? "-"} />
        <ResultRow label="Award date" value={verification.award_date ?? "-"} />
      </Box>
    </Stack>
  );
}

export default function CertificateVerificationPage() {
  const { hash = "" } = useParams<{ hash: string }>();
  const [search] = useSearchParams();
  const tenantId = search.get("tenant_id");
  const organizationId = search.get("organization_id");
  const normalized = hash.trim().toLowerCase();

  const query = useQuery({
    queryKey: ["certificate-verification", normalized, tenantId, organizationId],
    queryFn: () => verifyCertificate(normalized, tenantId, organizationId),
    staleTime: Infinity,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    retry: false,
  });

  return (
    <Box sx={{ maxWidth: 640, mx: "auto", px: 2, py: 6 }}>
      <Card variant="outlined" component="section" aria-labelledby="certificate-verification-heading">
        <CardContent>
          <Stack spacing={3}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <VerifiedOutlinedIcon aria-hidden />
              <Typography id="certificate-verification-heading" variant="h5" component="h1">
                Certificate verification
              </Typography>
            </Stack>
            <Box aria-live="polite" aria-busy={query.isLoading}>
              {query.isLoading ? (
                <Stack spacing={1} aria-label="Checking certificate">
                  <Skeleton variant="rounded" height={32} width={160} />
                  <Skeleton variant="text" />
                  <Skeleton variant="text" />
                </Stack>
              ) : query.isError ? (
                <Alert
                  severity="warning"
                  action={
                    <Button color="inherit" size="small" onClick={() => void query.refetch()}>
                      Retry
                    </Button>
                  }
                >
                  The certificate could not be checked right now. If you checked many
                  certificates, wait a minute before retrying.
                </Alert>
              ) : query.data ? (
                <VerificationResult verification={query.data} />
              ) : null}
            </Box>
            <Typography variant="body2" color="text.secondary">
              This page confirms only whether a certificate is current, with its issuer and
              award date. It does not show personal details.
            </Typography>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
