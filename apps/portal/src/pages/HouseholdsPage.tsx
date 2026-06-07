/**
 * Households Page
 * Full page for household management
 */

import { HouseholdManagement } from "@/components/finance/HouseholdManagement";
import Box from "@mui/material/Box";

export default function HouseholdsPage() {
  return (
    <Box sx={{ maxWidth: '80rem', mx: 'auto', px: { xs: 3, sm: 2 }, py: { xs: 5, sm: 4 } }}>
      <HouseholdManagement />
    </Box>
  );
}
