/**
 * Loading / load-failure card for the payment-gateway settings form.
 *
 * A failed M-Pesa or Stripe settings GET must NOT fall through to the blank
 * fallback form: that form is seeded with `is_enabled: false` and empty
 * credentials, so saving it would write `is_active: false` over a configured
 * gateway and switch off payment collection because of a read outage.
 */

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import { Box } from "@mui/material";

interface PaymentGatewayStateCardProps {
  /** Non-null once the settings read failed; null/undefined means "still loading". */
  loadError?: Error | null;
  onRetry: () => void;
}

export function PaymentGatewayStateCard({
  loadError,
  onRetry,
}: PaymentGatewayStateCardProps) {
  if (!loadError) {
    return (
      <Card>
        <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={24} />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent
        role="alert"
        sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, py: 4, textAlign: 'center' }}
      >
        <ErrorOutlineIcon sx={{ height: 32, width: 32, color: 'error.main' }} />
        <Box component="p" sx={{ fontWeight: 600 }}>
          Failed to load payment gateway settings
        </Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          {loadError.message || 'The saved gateway configuration could not be read.'}
        </Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Saving now would overwrite the stored configuration and could disable payment collection.
        </Box>
        <Button variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </CardContent>
    </Card>
  );
}
