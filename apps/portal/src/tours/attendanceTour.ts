import { TourDefinition } from "./types";

export const attendanceTour: TourDefinition = {
  id: "attendance",
  route: "/attendance",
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
        "Every student starts unmarked. Choose a status for each student deliberately; you can change it or clear it back to unmarked before you save.",
      placement: "left",
    },
    {
      target: "[data-tour='attendance-submit']",
      title: "Save & Submit",
      description:
        "Save is available once every student is marked. Saving needs a connection; nothing is queued while you are offline.",
      placement: "top",
    },
  ],
};
