/**
 * Tab navigation shared by every /tertiary/exams/* screen. Navigation is
 * presentation only: the backend decides access on every request.
 */
import { Link as RouterLink, useLocation } from "react-router-dom";
import Box from "@mui/material/Box";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import Link from "@mui/material/Link";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { EXAM_SECTIONS } from "./ExamsNavTabs.helpers";

export interface ExamSection {
  path: string;
  label: string;
  description: string;
}

export function ExamsNavTabs({ title }: { title: string }) {
  const { pathname } = useLocation();
  const active = EXAM_SECTIONS.find((section) => pathname.endsWith(section.path));
  return (
    <Box component="nav" aria-label="Exam sections" sx={{ mb: 3 }}>
      <Breadcrumbs aria-label="Breadcrumb" sx={{ mb: 1 }}>
        <Link component={RouterLink} to="/tertiary/exams" underline="hover" color="inherit">
          Exams
        </Link>
        <Typography color="text.primary">{title}</Typography>
      </Breadcrumbs>
      <Tabs
        value={active ? active.path : false}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        aria-label="Exam sections"
      >
        {EXAM_SECTIONS.map((section) => (
          <Tab
            key={section.path}
            value={section.path}
            label={section.label}
            component={RouterLink}
            to={section.path}
            sx={{ minHeight: 48 }}
          />
        ))}
      </Tabs>
    </Box>
  );
}
