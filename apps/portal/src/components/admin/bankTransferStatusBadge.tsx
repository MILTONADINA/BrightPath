/**
 * Status badge helper for BankTransferVerification
 */
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import Box from "@mui/material/Box";
import { Badge } from "@/components/ui/badge";

export function getTransferStatusBadge(status: string) {
  const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive'; icon: typeof AccessTimeIcon }> = {
    pending: { variant: 'secondary', icon: AccessTimeIcon },
    instructions_sent: { variant: 'default', icon: AccessTimeIcon },
    verified: { variant: 'default', icon: CheckCircleIcon },
    rejected: { variant: 'destructive', icon: CancelIcon },
  };

  const config = variants[status] || variants.pending;
  const Icon = config.icon;

  return (
    // Badge renders a MUI Chip and passes `children` through as the Chip's
    // `label`, so it deliberately forwards no `sx` of its own — the icon/text
    // row has to be laid out inside the label instead of on the Badge.
    <Badge variant={config.variant}>
      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
        <Icon sx={{ height: 12, width: 12 }} />
        {status.replace('_', ' ')}
      </Box>
    </Badge>
  );
}
