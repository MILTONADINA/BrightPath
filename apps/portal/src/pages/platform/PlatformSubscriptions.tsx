import { useNavigate } from "react-router-dom";
import BarChartIcon from "@mui/icons-material/BarChart";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SettingsIcon from "@mui/icons-material/Settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";

const PlatformSubscriptions = () => {
  const navigate = useNavigate();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Subscriptions & Entitlements</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Platform view of tenant plans and billing status
        </Box>
      </div>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CreditCardIcon sx={{ height: 20, width: 20 }} />
              Plan Mix
            </CardTitle>
            <CardDescription>Active subscriptions by tier</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span>Enterprise</span>
                <Box component="span" sx={{ fontWeight: 600 }}>12</Box>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span>Professional</span>
                <Box component="span" sx={{ fontWeight: 600 }}>45</Box>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                <span>Basic</span>
                <Box component="span" sx={{ fontWeight: 600 }}>128</Box>
              </Box>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <BarChartIcon sx={{ height: 20, width: 20 }} />
              Renewal Pipeline
            </CardTitle>
            <CardDescription>Upcoming renewals</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>28</Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Renewals this month</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <SettingsIcon sx={{ height: 20, width: 20 }} />
              Entitlements
            </CardTitle>
            <CardDescription>Feature toggles</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              sx={{ width: '100%' }}
              onClick={() => navigate("/platform/plans")}
            >
              Manage Features
            </Button>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default PlatformSubscriptions;
