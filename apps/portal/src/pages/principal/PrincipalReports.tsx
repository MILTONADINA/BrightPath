import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import DescriptionIcon from "@mui/icons-material/Description";
import Box from "@mui/material/Box";
import { useNavigate } from "react-router-dom";

const PrincipalReports = () => {
  const navigate = useNavigate();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Reports &amp; Insights</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            School-level academic and engagement reports
          </Box>
        </div>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card
          role="button"
          tabIndex={0}
          aria-label="Open academic performance reports"
          onClick={() => { void navigate("/reports"); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              void navigate("/reports"); // void: navigate does not reject
            }
          }}
          sx={{ cursor: "pointer" }}
        >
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

        <Card
          role="button"
          tabIndex={0}
          aria-label="Open attendance reports and insights"
          onClick={() => { void navigate("/analytics"); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              void navigate("/analytics"); // void: navigate does not reject
            }
          }}
          sx={{ cursor: "pointer" }}
        >
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon sx={{ height: 20, width: 20 }} />
              Attendance Reports
            </CardTitle>
            <CardDescription>Presence and absence analysis</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Monitor attendance trends and support cues for review
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default PrincipalReports;
