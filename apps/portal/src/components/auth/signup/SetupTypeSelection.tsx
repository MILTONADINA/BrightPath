import { useNavigate } from "react-router-dom";
import { onActivate } from "@/lib/a11y/activate";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import ApartmentIcon from "@mui/icons-material/Apartment";
import BusinessIcon from "@mui/icons-material/Business";
import { Box } from "@mui/material";

interface SetupTypeSelectionProps {
  onSelectType: (type: "standalone" | "group") => void;
}

export function SetupTypeSelection({ onSelectType }: SetupTypeSelectionProps) {
  const navigate = useNavigate();

  return (
    <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2.5 } }}>
      <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', textAlign: 'center', mb: { sm: 3 } }}>
        Choose how you want to set up your account
      </Box>

      <Box sx={{ display: 'grid', gap: { sm: 2 } }}>
        <Card
          sx={{ cursor: 'pointer', border: '2px solid', borderColor: 'divider', transition: 'all 150ms', '&:hover': { borderColor: 'primary.main', boxShadow: 3 } }}
          onClick={() => onSelectType("standalone")} role="button" tabIndex={0} onKeyDown={onActivate(() => { onSelectType("standalone") })}>
          <CardContent sx={{ p: { sm: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: { sm: 2 } }}>
              <Box sx={{ p: { sm: 1.5 }, borderRadius: 2, flexShrink: 0, bgcolor: 'action.selected' }}>
                <ApartmentIcon sx={{ height: { sm: 24 }, width: { sm: 24 }, color: 'primary.main' }} />
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1.125rem' }, mb: { sm: 1 } }}>
                  Standalone School
                </Box>
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                  Perfect for individual schools. Set up and manage a
                  single school with full administrative control.
                </Box>
              </Box>
            </Box>
          </CardContent>
        </Card>

        <Card
          sx={{ cursor: 'pointer', border: '2px solid', borderColor: 'divider', transition: 'all 150ms', '&:hover': { borderColor: 'primary.main', boxShadow: 3 } }}
          onClick={() => onSelectType("group")} role="button" tabIndex={0} onKeyDown={onActivate(() => { onSelectType("group") })}>
          <CardContent sx={{ p: { sm: 3 } }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: { sm: 2 } }}>
              <Box sx={{ p: { sm: 1.5 }, borderRadius: 2, flexShrink: 0, bgcolor: 'action.selected' }}>
                <BusinessIcon sx={{ height: { sm: 24 }, width: { sm: 24 }, color: 'primary.main' }} />
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box component="h3" sx={{ fontWeight: 600, fontSize: { sm: '1.125rem' }, mb: { sm: 1 } }}>
                  Group of Schools
                </Box>
                <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                  Ideal for managing multiple schools under one
                  organization with centralized oversight and reporting.
                </Box>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Box sx={{ mt: { sm: 3 }, textAlign: 'center' }}>
        <Button
          type="button"
          variant="link"
          sx={{ fontSize: { sm: '1rem' } }}
          onClick={() => { void navigate("/auth"); /* void: router navigation does not reject unhandled */ }}
        >
          Already have an account? Sign in
        </Button>
      </Box>
    </Box>
  );
}
