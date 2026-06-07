/**
 * Help Center Page
 * Public help and documentation -- no authentication required
 */

import { Link } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import { Button } from "@/components/ui/button";
import { HelpCenter } from "@/components/help/HelpCenter";

export default function HelpPage() {
  return (
    <Box sx={{ minHeight: '100vh', background: (theme) => `linear-gradient(to bottom, ${theme.palette.background.default}, ${alpha(theme.palette.action.hover, 0.2)})` }}>
      <Box sx={{ px: { sm: 2 }, py: { sm: 4 } ,  maxWidth: '64rem', mx: 'auto', px: 3, py: 5 }}>
        <Button
          variant="ghost"
          sx={{ mb: 4, minHeight: '44px' }}
          asChild
        >
          <Link to="/">
            <ArrowBackIcon sx={{  mr: 1 ,  height: '16px', width: '16px'  }} />
            Back to Home
          </Link>
        </Button>
        <HelpCenter />
      </Box>
    </Box>
  );
}
