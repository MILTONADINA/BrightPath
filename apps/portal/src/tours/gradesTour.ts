import { TourDefinition } from "./types";

export const gradesTour: TourDefinition = {
  id: "grades",
  route: "/portal/grades",
  steps: [
    {
      target: "[data-tour='class-subject-selector']",
      title: "Select Class & Subject",
      description:
        "Choose the class and subject combination you want to enter grades for. The student list will load automatically.",
      placement: "bottom",
    },
    {
      target: "[data-tour='grade-entry-table']",
      title: "Grade Entry Table",
      description:
        "Enter marks directly into the table cells. Use Tab to move between fields quickly. Invalid entries will be highlighted in red.",
      placement: "top",
    },
    {
      target: "[data-tour='auto-save-indicator']",
      title: "Auto-Save",
      description:
        "Your changes are saved automatically as you type. Look for the green checkmark to confirm your entries have been recorded.",
      placement: "left",
    },
    {
      target: "[data-tour='grades-submit']",
      title: "Submit Grades",
      description:
        "When all grades are entered, submit them for review. Submitted grades go through a verification workflow before release to students and parents.",
      placement: "top",
    },
  ],
};
