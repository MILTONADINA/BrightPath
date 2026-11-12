/**
 * Consents section of the Privacy settings page, extracted unchanged in
 * behaviour so the page stays under the portal file cap while feature 08 adds
 * the profile telemetry stance. Consent purposes are the legal agreements
 * (privacy policy, terms); there is no analytics consent here, so no analytics
 * toggle exists (feature 08 Screen Requirements).
 */
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Link from "@mui/material/Link";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import PrivacyTipIcon from "@mui/icons-material/PrivacyTip";
import { Link as RouterLink } from "react-router-dom";
import { ErrorState } from "@/components/shared/ErrorState";
import { useUserConsents } from "@/hooks/useUserConsents";

export function PrivacyConsentsSection() {
  const { statuses, isLoading, error, refetch, setConsent } = useUserConsents();

  return (
    <Paper variant="outlined" component="section" aria-labelledby="consents-heading" sx={{ p: 2 }}>
      <Typography
        id="consents-heading"
        variant="h6"
        component="h2"
        sx={{ display: "flex", alignItems: "center", gap: 1 }}
      >
        <PrivacyTipIcon aria-hidden="true" sx={{ height: 18, width: 18, color: "primary.main" }} />
        Consents
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Manage the legal agreements you have accepted. Withdrawing consent may limit your use of
        BrightPath.
      </Typography>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {isLoading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
            <CircularProgress size={24} aria-label="Loading consents" />
          </Box>
        ) : error ? (
          <ErrorState
            error={error}
            title="Consent history unavailable"
            message="Your consent status could not be verified. No consent action is available until the read succeeds."
            retry={() => void refetch()}
          />
        ) : (
          statuses.map((status) => (
            <Box
              key={status.definition.purpose}
              sx={{
                display: "flex",
                flexDirection: { xs: "column", sm: "row" },
                alignItems: { sm: "center" },
                justifyContent: "space-between",
                gap: 1.5,
                p: 2,
                border: 1,
                borderColor: "divider",
                borderRadius: 2,
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                  <Link
                    component={RouterLink}
                    to={status.definition.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{ fontWeight: 600 }}
                  >
                    {status.definition.label}
                  </Link>
                  {status.accepted ? (
                    <Chip
                      size="small"
                      color={status.outdated ? "warning" : "success"}
                      label={status.outdated ? "Update available" : "Accepted"}
                    />
                  ) : (
                    <Chip size="small" color="default" label="Not accepted" />
                  )}
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  {status.definition.description}
                </Typography>
                {status.current && (
                  <Typography variant="caption" color="text.secondary">
                    {status.accepted ? "Accepted" : "Withdrawn"} version {status.current.version} on{" "}
                    {new Date(status.current.accepted_at).toLocaleDateString()}
                  </Typography>
                )}
              </Box>
              <Box sx={{ flexShrink: 0 }}>
                {status.accepted && !status.outdated ? (
                  <Button
                    variant="outlined"
                    color="warning"
                    size="small"
                    disabled={setConsent.isPending}
                    onClick={() =>
                      setConsent.mutate({ purpose: status.definition.purpose, accepted: false })
                    }
                  >
                    Withdraw
                  </Button>
                ) : (
                  <Button
                    variant="contained"
                    size="small"
                    disabled={setConsent.isPending}
                    onClick={() =>
                      setConsent.mutate({ purpose: status.definition.purpose, accepted: true })
                    }
                  >
                    {status.outdated ? "Accept update" : "Accept"}
                  </Button>
                )}
              </Box>
            </Box>
          ))
        )}
      </Box>
    </Paper>
  );
}
