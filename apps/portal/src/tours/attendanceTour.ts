import { TourDefinition } from "./types";

export const attendanceTour: TourDefinition = {
  id: "attendance",
  route: "/portal/attendance",
  steps: [
    {
      target: "[data-tour='class-selector']",
      title: "Select a Class",
      description:
        "Start by choosing which class you want to mark attendance for. Classes are grouped by grade/stream.",
      placement: "bottom",
    },
    {
      target: "[data-tour='date-picker']",
      title: "Pick the Date",
      description:
        "Select the date for this attendance session. It defaults to today, but you can backfill previous days if needed.",
      placement: "bottom",
    },
    {
      target: "[data-tour='attendance-actions']",
      title: "Mark Attendance",
      description:
        "Tap Present, Absent, or Late for each student. You can also use 'Mark All Present' for quick entry and then adjust individual students.",
      placement: "left",
    },
    {
      target: "[data-tour='attendance-submit']",
      title: "Save & Submit",
      description:
        "Once you are done, hit Save to record attendance. Saved records sync automatically — even offline, they will upload when connectivity returns.",
      placement: "top",
    },
  ],
};
