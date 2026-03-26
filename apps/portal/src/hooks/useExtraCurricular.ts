import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Types
interface Activity {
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

interface ActivityParticipation {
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

interface ActivitySession {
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

interface House {
  id: string;
  name: string;
  color?: string;
  motto?: string;
  head_student_id?: string;
  patron_staff_id?: string;
  _count?: { student_house_assignments: number };
  tenant_id: string;
}

interface HousePoints {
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

interface ActivitiesStats {
  totalActivities: number;
  activeActivities: number;
  totalParticipation: number;
  totalSessions: number;
  upcomingSessions: number;
  totalHouses: number;
  activitiesByCategory: { category: string; _count: number }[];
}

// ========== ACTIVITIES ==========
export function useActivities(filters?: { category?: string; status?: string; search?: string }) {
  return useQuery({
    queryKey: ["activities", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.category) params.append("category", filters.category);
      if (filters?.status) params.append("status", filters.status);
      if (filters?.search) params.append("search", filters.search);
      const { data } = await backendApi.get(`/activities?${params}`);
      return data.data as Activity[];
    },
  });
}

export function useActivity(id: string) {
  return useQuery({
    queryKey: ["activity", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/activities/${id}`);
      return data.data as Activity;
    },
    enabled: !!id,
  });
}

export function useCreateActivity() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (activity: Partial<Activity>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "extra_curricular_activities");
      const { data } = await backendApi.post("/activities", activity);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.created", entityType: "activity", entityId: data.data?.id,
        details: { name: activity.name },
      });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast({ title: "Activity created successfully" });
    },
    onError: () => { toast({ title: "Failed to create activity", variant: "destructive" }); },
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Activity> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "extra_curricular_activities", id);
      const response = await backendApi.patch(`/activities/${id}`, data);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.updated", entityType: "activity", entityId: id,
        details: { updates: Object.keys(data) },
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast({ title: "Activity updated successfully" });
    },
    onError: () => { toast({ title: "Failed to update activity", variant: "destructive" }); },
  });
}

// ========== PARTICIPATION ==========
export function useActivityParticipation(filters?: { activityId?: string; studentId?: string; status?: string }) {
  return useQuery({
    queryKey: ["activity-participation", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.activityId) params.append("activityId", filters.activityId);
      if (filters?.studentId) params.append("studentId", filters.studentId);
      if (filters?.status) params.append("status", filters.status);
      const { data } = await backendApi.get(`/activities/participation/list?${params}`);
      return data.data as ActivityParticipation[];
    },
  });
}

export function useEnrollInActivity() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ activityId, studentId, role }: { activityId: string; studentId: string; role?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "activity_participation");
      const { data } = await backendApi.post(`/activities/${activityId}/enroll`, { studentId, role });
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.student_enrolled", entityType: "activity_participation", entityId: data.data?.id,
        details: { activityId, studentId },
      });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-participation"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast({ title: "Student enrolled successfully" });
    },
    onError: () => { toast({ title: "Failed to enroll student", variant: "destructive" }); },
  });
}

export function useUnenrollFromActivity() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (participationId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "activity_participation", participationId);
      const { data } = await backendApi.delete(`/activities/participation/${participationId}`);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.student_unenrolled", entityType: "activity_participation", entityId: participationId,
        details: { unenrolled: true },
      });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-participation"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast({ title: "Student unenrolled" });
    },
    onError: () => { toast({ title: "Failed to unenroll student", variant: "destructive" }); },
  });
}

// ========== SESSIONS ==========
export function useActivitySessions(filters?: { activityId?: string; fromDate?: string; toDate?: string; upcoming?: boolean }) {
  return useQuery({
    queryKey: ["activity-sessions", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.activityId) params.append("activityId", filters.activityId);
      if (filters?.fromDate) params.append("fromDate", filters.fromDate);
      if (filters?.toDate) params.append("toDate", filters.toDate);
      if (filters?.upcoming) params.append("upcoming", "true");
      const { data } = await backendApi.get(`/activities/sessions/list?${params}`);
      return data.data as ActivitySession[];
    },
  });
}

export function useCreateActivitySession() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ activityId, ...session }: Partial<ActivitySession> & { activityId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "activity_sessions");
      const { data } = await backendApi.post(`/activities/${activityId}/sessions`, session);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.session_created", entityType: "activity_session", entityId: data.data?.id,
        details: { activityId, date: session.session_date },
      });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-sessions"] });
      toast({ title: "Session scheduled successfully" });
    },
    onError: () => { toast({ title: "Failed to schedule session", variant: "destructive" }); },
  });
}

export function useCancelSession() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "activity_sessions", id);
      const { data } = await backendApi.post(`/activities/sessions/${id}/cancel`, { reason });
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.session_cancelled", entityType: "activity_session", entityId: id,
        details: { reason },
      });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-sessions"] });
      toast({ title: "Session cancelled" });
    },
    onError: () => { toast({ title: "Failed to cancel session", variant: "destructive" }); },
  });
}

export function useRecordSessionAttendance() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, attendees }: { id: string; attendees: { studentId: string; present: boolean }[] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "activity_sessions", id);
      const { data } = await backendApi.post(`/activities/sessions/${id}/attendance`, { attendees });
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "activity.attendance_recorded", entityType: "activity_session", entityId: id,
        details: { attendeeCount: attendees.length },
      });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-sessions"] });
      toast({ title: "Attendance recorded" });
    },
    onError: () => { toast({ title: "Failed to record attendance", variant: "destructive" }); },
  });
}

// ========== HOUSES ==========
export function useHouses() {
  return useQuery({
    queryKey: ["houses"],
    queryFn: async () => {
      const { data } = await backendApi.get("/activities/houses/list");
      return data.data as House[];
    },
  });
}

export function useCreateHouse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (house: Partial<House>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "houses");
      const { data } = await backendApi.post("/activities/houses", house);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "house.created", entityType: "house", entityId: data.data?.id,
        details: { name: house.name },
      });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["houses"] });
      toast({ title: "House created successfully" });
    },
    onError: () => { toast({ title: "Failed to create house", variant: "destructive" }); },
  });
}

export function useUpdateHouse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<House> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "houses", id);
      const response = await backendApi.patch(`/activities/houses/${id}`, data);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "house.updated", entityType: "house", entityId: id,
        details: { updates: Object.keys(data) },
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["houses"] });
      toast({ title: "House updated successfully" });
    },
    onError: () => { toast({ title: "Failed to update house", variant: "destructive" }); },
  });
}

export function useAssignStudentToHouse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: { studentId: string; houseId: string; academicYearId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "student_house_assignments");
      const response = await backendApi.post("/activities/houses/assign", data);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "house.student_assigned", entityType: "student_house_assignment",
        details: { studentId: data.studentId, houseId: data.houseId },
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["houses"] });
      toast({ title: "Student assigned to house" });
    },
    onError: () => { toast({ title: "Failed to assign student", variant: "destructive" }); },
  });
}

// ========== HOUSE POINTS ==========
export function useHousePointsLeaderboard(academicYearId?: string) {
  return useQuery({
    queryKey: ["house-points-leaderboard", academicYearId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (academicYearId) params.append("academicYearId", academicYearId);
      const { data } = await backendApi.get(`/activities/houses/leaderboard?${params}`);
      return data.data as { house: House; totalPoints: number }[];
    },
  });
}

export function useHousePointsHistory(houseId: string) {
  return useQuery({
    queryKey: ["house-points-history", houseId],
    queryFn: async () => {
      const { data } = await backendApi.get(`/activities/houses/${houseId}/points-history`);
      return data.data as HousePoints[];
    },
    enabled: !!houseId,
  });
}

export function useAwardHousePoints() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ houseId, ...data }: { houseId: string; studentId?: string; points: number; reason: string; academicYearId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "house_points");
      const response = await backendApi.post(`/activities/houses/${houseId}/points`, data);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "house.points_awarded", entityType: "house_points",
        details: { houseId, points: data.points, reason: data.reason },
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["house-points-leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["house-points-history"] });
      toast({ title: "Points awarded" });
    },
    onError: () => { toast({ title: "Failed to award points", variant: "destructive" }); },
  });
}

export function useDeductHousePoints() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ houseId, ...data }: { houseId: string; studentId?: string; points: number; reason: string; academicYearId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "house_points");
      const response = await backendApi.post(`/activities/houses/${houseId}/deduct`, data);
      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "house.points_deducted", entityType: "house_points",
        details: { houseId, points: data.points, reason: data.reason },
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["house-points-leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["house-points-history"] });
      toast({ title: "Points deducted" });
    },
    onError: () => { toast({ title: "Failed to deduct points", variant: "destructive" }); },
  });
}

// ========== STUDENT ACTIVITIES ==========
export function useStudentActivities(studentId: string) {
  return useQuery({
    queryKey: ["student-activities", studentId],
    queryFn: async () => {
      const { data } = await backendApi.get(`/activities/students/${studentId}`);
      return data.data as { activities: (Activity & { role: string; enrolledAt: string })[]; house?: House };
    },
    enabled: !!studentId,
  });
}

// ========== STATS ==========
export function useActivitiesStats() {
  return useQuery({
    queryKey: ["activities-stats"],
    queryFn: async () => {
      const { data } = await backendApi.get("/activities/stats/overview");
      return data.data as ActivitiesStats;
    },
  });
}
