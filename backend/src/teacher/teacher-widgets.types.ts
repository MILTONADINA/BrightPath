/** Response shapes for the teacher dashboard widget endpoints. */

export interface ClassPerformanceWidget {
  name: string;
  students: number;
  average: number;
  trend: 'up' | 'down';
}

export interface GradingTaskWidget {
  id: string;
  assessment: string;
  class: string;
  subject: string;
  submitted: number;
  total: number;
  pending: number;
  deadline: string;
}

export interface UpcomingClassWidget {
  id: string;
  start_time: string;
  end_time: string;
  day_of_week: string;
  room: string;
  subject: { name: string };
  class: { name: string };
}
