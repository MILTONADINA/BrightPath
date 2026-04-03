export type { TourStep, TourDefinition } from "./types";
export { dashboardTour } from "./dashboardTour";
export { attendanceTour } from "./attendanceTour";
export { gradesTour } from "./gradesTour";

import { TourDefinition } from "./types";
import { dashboardTour } from "./dashboardTour";
import { attendanceTour } from "./attendanceTour";
import { gradesTour } from "./gradesTour";

/** All registered tours. Add new tour definitions here. */
export const allTours: TourDefinition[] = [
  dashboardTour,
  attendanceTour,
  gradesTour,
];
