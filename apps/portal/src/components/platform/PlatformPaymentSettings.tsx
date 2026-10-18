import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { Alert, AlertTitle, Box, Typography } from '@mui/material';

/**
 * Kept as an explicit non-operational boundary for old direct imports.
 *
 * Platform provider credentials are deployment-owned secrets. BrightPath has
 * no canonical backend mutation contract for changing them from the browser,
 * so this component must not manufacture one or collect secrets client-side.
 * The route and navigation entry remain absent until such a contract exists.
 */
export function PlatformPaymentSettings() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography component="h2" variant="h5" sx={{ fontWeight: 700 }}>
        Platform payment configuration
      </Typography>
      <Alert severity="info" icon={<InfoOutlinedIcon />}>
        <AlertTitle>Managed by deployment operators</AlertTitle>
        Platform payment-provider credentials are not editable in the portal.
        Tenant payment gateways remain available in each school&apos;s integration
        settings.
      </Alert>
    </Box>
  );
}
