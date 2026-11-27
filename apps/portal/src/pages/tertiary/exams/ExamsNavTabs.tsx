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

export interface ExamSection {
  path: string;
  label: string;
  description: string;
}

export const EXAM_SECTIONS: ExamSection[] = [
  { path: "/tertiary/exams/modes", label: "Modes", description: "Turn each exam mode on or off, one at a time." },
  { path: "/tertiary/exams/periods", label: "Periods", description: "Registration windows, publication and corrections." },
  { path: "/tertiary/exams/registrations", label: "Registrations", description: "Review and decide exam registrations." },
  { path: "/tertiary/exams/slips", label: "Slips", description: "Issue printable exam slips for approved registrations." },
  { path: "/tertiary/exams/timetable", label: "Timetable", description: "Build and publish exam timetables." },
  { path: "/tertiary/exams/venues", label: "Venues", description: "Venue capacity and safety evidence." },
  { path: "/tertiary/exams/seating", label: "Seating", description: "Seating plans and seat reservations." },
  { path: "/tertiary/exams/invigilators", label: "Invigilators", description: "Invigilator assignments." },
  { path: "/tertiary/exams/eligibility", label: "Eligibility", description: "Eligibility and arrangements." },
  { path: "/tertiary/exams/results", label: "Results", description: "Marking, moderation and publication." },
  { path: "/tertiary/exams/custody", label: "Custody", description: "Script custody and integrity." },
  { path: "/tertiary/exams/reports", label: "Reports", description: "Exam reports." },
];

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
