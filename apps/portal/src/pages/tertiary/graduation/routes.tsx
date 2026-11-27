/**
 * Feature 84 graduation staff routes. Spread by support.routes.tsx. The route
 * guard is presentation only; the backend grant decides every read.
 */
import type { RouteObject } from "react-router-dom";
import { rbacRoute } from "@/routes/route-helpers";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

const GraduationPage = lazyWithRetry(
  () => import("./GraduationPage"),
  "GraduationPage",
);

export const tertiaryGraduationRoutes: RouteObject[] = [
  rbacRoute("/tertiary/graduation", GraduationPage),
];
