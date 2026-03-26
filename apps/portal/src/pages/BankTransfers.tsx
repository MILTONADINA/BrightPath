import { BankTransferVerification } from '@/components/admin/BankTransferVerification';
import Box from "@mui/material/Box";

export default function BankTransfersPage() {
  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <BankTransferVerification />
    </Box>
  );
}
