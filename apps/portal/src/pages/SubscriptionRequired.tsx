import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useCapabilities } from "@/hooks/useCapabilities";

// Final billing destinations (/settings/billing redirects to the first).
const BILLING_ROUTES = ["/finance/subscription-billing", "/owner/billing"];

/**
 * Shown when the backend SubscriptionGuard denies a business call with 402
 * Payment Required. It makes no business-data calls itself, so a lapsed tenant
 * sees the billing state instead of a generic failure.
 */
export default function SubscriptionRequired() {
  const { canAccessRoute } = useCapabilities();
  const billingRoute = BILLING_ROUTES.find((route) => canAccessRoute(route));

  return (
    <Box
      role="alert"
      sx={{ maxWidth: 560, mx: "auto", mt: 8, p: 3, textAlign: "center" }}
    >
      <Typography component="h1" variant="h4" sx={{ fontWeight: 700, mb: 2 }}>
        Subscription not active
      </Typography>
      <Typography sx={{ mb: 3 }}>
        Your school&apos;s subscription is not active, so school data is
        unavailable until billing is updated.{" "}
        {billingRoute
          ? "If you cannot open billing, please contact your school administrator."
          : "Please contact your school administrator."}
      </Typography>
      {billingRoute && (
        <Button variant="contained" href={billingRoute}>
          Open billing
        </Button>
      )}
    </Box>
  );
}
