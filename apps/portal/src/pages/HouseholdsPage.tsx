/**
 * Households Page
 * Full page for household management
 */

import { HouseholdManagement } from "@/components/finance/HouseholdManagement";
import Box from "@mui/material/Box";

export default function HouseholdsPage() {
  return (
    <Box sx={{ px: { sm: 2 }, py: { sm: 4 } ,  maxWidth: '80rem', mx: 'auto', px: 3, py: 5 }}>
      <HouseholdManagement />
    </Box>
  );
}
