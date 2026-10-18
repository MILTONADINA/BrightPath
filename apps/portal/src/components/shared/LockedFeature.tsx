import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import LockIcon from "@mui/icons-material/Lock";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";

type LockedFeatureProps = {
  featureName: string;
  description: string;
  requiredPlan?: string;
  icon?: React.ReactNode;
};

export function LockedFeature({
  featureName,
  description,
  requiredPlan,
  icon,
}: LockedFeatureProps) {
  const navigate = useNavigate();

  return (
    <Card sx={{ border: 2, borderStyle: 'dashed' }}>
      <CardHeader sx={{ textAlign: 'center' }}>
        <Box sx={{ mx: 'auto', width: '3rem', height: '3rem', borderRadius: '50%', bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 2 }}>
          {icon || <LockIcon sx={{ height: '1.5rem', width: '1.5rem', color: 'text.secondary' }} />}
        </Box>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
          <LockIcon sx={{ height: '1.25rem', width: '1.25rem' }} />
          {featureName}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, textAlign: 'center' }}>
        {requiredPlan && (
          <Box>
            <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Available on:</Typography>
            <Badge variant="outline" sx={{ fontSize: '1rem', px: 2, py: 0.5 }}>
              {requiredPlan}
            </Badge>
          </Box>
        )}

        <Box sx={{ '& > * + *': { mt: 1 } }}>
          <Button
            onClick={() => { void navigate("/settings"); /* navigate result is handled by the router */ }}
            sx={{ width: '100%' }}
          >
            <TrendingUpIcon sx={{ mr: 1, height: '1rem', width: '1rem' }} />
            Request Upgrade
          </Button>

          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Contact our team to enable this feature for your school
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
}
