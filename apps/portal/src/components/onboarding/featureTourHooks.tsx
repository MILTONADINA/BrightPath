import { useNavigate } from "react-router-dom";

interface TourStep {
  title: string;
  content: string;
  target?: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export function useStudentTour() {
  const navigate = useNavigate();

  const steps: TourStep[] = [
    {
      title: "Welcome!",
      content: "Here's a quick tour to help you get started with BrightPath.",
    },
    {
      title: "Your Dashboard",
      content: "Your dashboard shows your schedule, upcoming assignments, and recent announcements.",
    },
    {
      title: "View Grades",
      content: "Check your grades and academic progress. Grades are released by your teachers after verification.",
      action: {
        label: "View My Grades",
        onClick: () => navigate('/student/grades'),
      },
    },
    {
      title: "Check Attendance",
      content: "Monitor your attendance record. Maintain good attendance for academic success!",
      action: {
        label: "View Attendance",
        onClick: () => navigate('/student/attendance'),
      },
    },
    {
      title: "Fee Payments",
      content: "View your fee balance and make payments using M-Pesa or other methods.",
      action: {
        label: "View Fees",
        onClick: () => navigate('/student/fees'),
      },
    },
    {
      title: "Ready to Go!",
      content: "Explore the platform and don't hesitate to ask your teachers if you need help.",
    },
  ];

  return steps;
}

export function useParentTour() {
  const navigate = useNavigate();

  const steps: TourStep[] = [
    {
      title: "Welcome, Parent/Guardian!",
      content: "Let's show you how to stay connected with your child's education.",
    },
    {
      title: "Your Children",
      content: "View all your children's information in one place. Switch between children easily.",
    },
    {
      title: "Academic Progress",
      content: "Monitor your child's grades, attendance, and overall academic performance.",
      action: {
        label: "View Grades",
        onClick: () => navigate('/parent/child-grades'),
      },
    },
    {
      title: "Fee Management",
      content: "View fee statements and make payments directly from the portal. Payment history is always available.",
      action: {
        label: "View Fees",
        onClick: () => navigate('/parent/child-fees'),
      },
    },
    {
      title: "Communication",
      content: "Receive announcements from teachers and school administration. You can also send messages when needed.",
      action: {
        label: "View Messages",
        onClick: () => navigate('/communication'),
      },
    },
    {
      title: "All Set!",
      content: "You're ready to stay connected with your child's education journey.",
    },
  ];

  return steps;
}
