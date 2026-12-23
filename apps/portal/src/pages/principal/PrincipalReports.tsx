import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import DescriptionIcon from "@mui/icons-material/Description";
import Box from "@mui/material/Box";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import Link from "@mui/material/Link";
import {
  LINKED_REPORT_PROJECTIONS,
  REPORT_PROJECTION_TITLES,
  reportProjectionPath,
} from "@/lib/api/tenant-isolation-reports";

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

      {/* Feature 37 US-37.4: bounded report projections with consistency labels.
          Links appear only for registered projections. */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            Report projections
          </CardTitle>
          <CardDescription>Live or snapshot views that state their cohort, currency and time</CardDescription>
        </CardHeader>
        <CardContent>
          {LINKED_REPORT_PROJECTIONS.length === 0 ? (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              No report projection is available for your school yet.
            </Box>
          ) : (
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {LINKED_REPORT_PROJECTIONS.map((name) => (
                <li key={name}>
                  <Link component={RouterLink} to={reportProjectionPath(name)}>
                    {REPORT_PROJECTION_TITLES[name] ?? name}
                  </Link>
                </li>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default PrincipalReports;
