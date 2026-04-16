/**
 * Extra-Curricular - shared types
 */

export interface Activity {
  id: string;
  name: string;
  description?: string;
  category: string;
  status: string;
  schedule?: string;
  location?: string;
  coordinator_id?: string;
  max_participants?: number;
  _count?: { activity_participation: number; activity_sessions: number; };
  tenant_id: string;
}

export interface ActivityParticipation {
  id: string;
  student_id: string;
  activity_id: string;
  role: string;
  status: string;
  enrolled_at: string;
  left_at?: string;
  students?: { first_name: string; last_name: string };
  extra_curricular_activities?: Activity;
}

export interface ActivitySession {
  id: string;
  activity_id: string;
  session_date: string;
  start_time?: string;
  end_time?: string;
  location?: string;
  notes?: string;
  status: string;
  cancellation_reason?: string;
  attendance_data?: { studentId: string; present: boolean }[];
  extra_curricular_activities?: Activity;
}

export interface House {
  id: string;
  name: string;
  color?: string;
  motto?: string;
  head_student_id?: string;
  patron_staff_id?: string;
  _count?: { student_house_assignments: number };
  tenant_id: string;
}

export interface HousePoints {
  id: string;
  house_id: string;
  student_id?: string;
  points: number;
  reason: string;
  academic_year_id: string;
  awarded_by?: string;
  awarded_at: string;
  students?: { first_name: string; last_name: string };
}

export interface ActivitiesStats {
  totalActivities: number;
  activeActivities: number;
  totalParticipation: number;
  totalSessions: number;
  upcomingSessions: number;
  totalHouses: number;
  activitiesByCategory: { category: string; _count: number }[];
}
