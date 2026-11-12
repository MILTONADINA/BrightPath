/**
 * Feature 55 Screen Requirements - provider callback cards on the
 * Integrations page. States are Not enabled, Configured, Degraded and
 * Disabled. V1 shows email (Resend delivery status, O-55-1) as the only
 * callback provider; every other provider is Not enabled.
 *
 * Release 1 admits no provider callback, so the email card is Disabled until
 * the signed release profile admits it. No endpoint reports the last
 * verified callback time or the reconciliation count yet, so both render as
 * explicitly unavailable instead of a guessed value (open question).
 */
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router-dom";

export type CallbackCardState =
  | "Not enabled"
  | "Configured"
  | "Degraded"
  | "Disabled";

export interface CallbackProviderCard {
  id: string;
  name: string;
  purpose: string;
  state: CallbackCardState;
  /** null = no endpoint reports it; rendered as unavailable, never guessed. */
  lastVerifiedCallbackAt: string | null;
  reconciliationCount: number | null;
}

export const V1_CALLBACK_PROVIDERS: readonly CallbackProviderCard[] = [
  {
    id: "email",
    name: "Email (Resend delivery status)",
    purpose: "Delivery and bounce status for sent email",
    state: "Disabled",
    lastVerifiedCallbackAt: null,
    reconciliationCount: null,
  },
  ...[
    ["mpesa", "M-Pesa payments"],
    ["airtel", "Airtel Money payments"],
    ["mtn", "MTN Mobile Money payments"],
    ["stripe", "Card payments"],
    ["sms", "SMS delivery status"],
    ["whatsapp", "WhatsApp delivery status"],
  ].map(([id, name]) => ({
    id,
    name,
    purpose: "Not part of this release",
    state: "Not enabled" as const,
    lastVerifiedCallbackAt: null,
    reconciliationCount: null,
  })),
];

const STATE_COLOR: Record<
  CallbackCardState,
  "default" | "success" | "warning"
> = {
  "Not enabled": "default",
  Configured: "success",
  Degraded: "warning",
  Disabled: "default",
};

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2">{value}</Typography>
    </Box>
  );
}

export function ProviderCallbackStatusCards({
  providers = V1_CALLBACK_PROVIDERS,
}: {
  providers?: readonly CallbackProviderCard[];
}) {
  return (
    <Box component="section" aria-labelledby="provider-callbacks-heading" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box>
        <Typography id="provider-callbacks-heading" variant="h6" component="h2">
          Provider callbacks
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Signed provider notifications received by BrightPath.{" "}
          <Link component={RouterLink} to="/admin/integrations/callbacks" sx={{ display: "inline-block", minHeight: 24 }}>
            Review receipts
          </Link>
        </Typography>
      </Box>
      <Box
        component="ul"
        sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 2, gridTemplateColumns: { md: "repeat(2, 1fr)" } }}
      >
        {providers.map((provider) => (
          <Card component="li" key={provider.id} variant="outlined" data-provider={provider.id}>
            <CardContent sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, alignItems: "flex-start" }}>
                <Box>
                  <Typography variant="subtitle1" component="h3">
                    {provider.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {provider.purpose}
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  variant="outlined"
                  color={STATE_COLOR[provider.state]}
                  label={provider.state}
                  aria-label={`State: ${provider.state}`}
                />
              </Box>
              {provider.state !== "Not enabled" && (
                <>
                  <Fact
                    label="Last verified callback"
                    value={
                      provider.lastVerifiedCallbackAt
                        ? new Date(provider.lastVerifiedCallbackAt).toLocaleString()
                        : "Unavailable"
                    }
                  />
                  <Fact
                    label="Waiting for reconciliation"
                    value={
                      provider.reconciliationCount === null
                        ? "Unavailable"
                        : String(provider.reconciliationCount)
                    }
                  />
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </Box>
    </Box>
  );
}
