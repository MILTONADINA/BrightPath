import type { ExamSection } from "./ExamsNavTabs";

export const EXAM_SECTIONS: ExamSection[] = [
  { path: "/tertiary/exams/accommodations", label: "Accommodations", description: "Request or approve exam adjustments." },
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
