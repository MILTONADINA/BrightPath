import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ApartmentIcon from "@mui/icons-material/Apartment";
import TimelineIcon from "@mui/icons-material/Timeline";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";

const TenantsDirectory = () => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Tenants Directory</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          List and search tenants with health badges
        </Box>
      </div>

      <Box sx={{ display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ApartmentIcon sx={{ height: 20, width: 20 }} />
                  Kenya Education Network
                </CardTitle>
                <CardDescription>5 schools • Enterprise Plan</CardDescription>
              </div>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Badge variant="outline" sx={{ gap: 0.5 }}>
                  <TimelineIcon sx={{ height: 12, width: 12, color: 'success.main' }} />
                  Healthy
                </Badge>
                <Button size="sm" variant="outline">
                  <VisibilityIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  View
                </Button>
              </Box>
            </Box>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2, fontSize: '0.875rem' }}>
              <div>
                <Box component="p" sx={{ color: 'text.secondary' }}>Monthly Usage</Box>
                <Box component="p" sx={{ fontWeight: 600 }}>4,250 students</Box>
              </div>
              <div>
                <Box component="p" sx={{ color: 'text.secondary' }}>SMS Volume</Box>
                <Box component="p" sx={{ fontWeight: 600 }}>12,500 messages</Box>
              </div>
              <div>
                <Box component="p" sx={{ color: 'text.secondary' }}>Status</Box>
                <Box component="p" sx={{ fontWeight: 600, color: 'success.main' }}>Active</Box>
              </div>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default TenantsDirectory;
