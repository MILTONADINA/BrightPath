import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";

const PrincipalReports = () => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Reports & Insights</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            School-level academic and engagement reports
          </Box>
        </div>
        <Button>
          <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Export Report
        </Button>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon sx={{ height: 20, width: 20 }} />
              Academic Performance
            </CardTitle>
            <CardDescription>Grade distributions and trends</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              View school-wide academic performance metrics
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon sx={{ height: 20, width: 20 }} />
              Attendance Reports
            </CardTitle>
            <CardDescription>Presence and absence analysis</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Monitor attendance trends and at-risk indicators
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default PrincipalReports;
