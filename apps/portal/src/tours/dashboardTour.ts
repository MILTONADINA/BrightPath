import { TourDefinition } from "./types";

export const dashboardTour: TourDefinition = {
  id: "dashboard",
  route: "/portal/dashboard",
  steps: [
    {
      title: "Welcome to BrightPath!",
      description:
        "Let us show you around. This quick tour will help you get familiar with the key areas of your dashboard. You can skip at any time.",
    },
    {
      target: "[data-tour='sidebar-nav']",
      title: "Sidebar Navigation",
      description:
        "Use the sidebar to navigate between modules — attendance, grades, communication, finance, and more.",
      placement: "right",
    },
    {
      target: "[data-tour='quick-stats']",
      title: "Quick Stats",
      description:
        "These cards give you an at-a-glance overview of key metrics: student count, attendance rates, pending tasks, and recent alerts.",
      placement: "bottom",
    },
    {
      target: "[data-tour='recent-activity']",
      title: "Recent Activity",
      description:
        "Stay up to date with the latest events — new enrolments, grade submissions, fee payments, and announcements.",
      placement: "top",
    },
    {
      target: "[data-tour='settings-link']",
      title: "Settings",
      description:
        "Access school settings, user preferences, and notification configurations from here. You can also reset this tour from Settings.",
      placement: "bottom",
    },
  ],
};
