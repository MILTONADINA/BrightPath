import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/use-toast";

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
  _count?: {
    activity_participation: number;
    activity_sessions: number;
  };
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
export function useActivities(filters?: {
  category?: string;
  status?: string;
  search?: string;
}) {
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

  return useMutation({
    mutationFn: async (activity: Partial<Activity>) => {
      const { data } = await backendApi.post("/activities", activity);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast({ title: "Activity created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create activity", variant: "destructive" });
    },
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Activity> & { id: string }) => {
      const response = await backendApi.patch(`/activities/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast({ title: "Activity updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update activity", variant: "destructive" });
    },
  });
}

// ========== PARTICIPATION ==========
export function useActivityParticipation(filters?: {
  activityId?: string;
  studentId?: string;
  status?: string;
}) {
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

  return useMutation({
    mutationFn: async ({ activityId, studentId, role }: { activityId: string; studentId: string; role?: string }) => {
      const { data } = await backendApi.post(`/activities/${activityId}/enroll`, { studentId, role });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-participation"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast({ title: "Student enrolled successfully" });
    },
    onError: () => {
      toast({ title: "Failed to enroll student", variant: "destructive" });
    },
  });
}

export function useUnenrollFromActivity() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (participationId: string) => {
      const { data } = await backendApi.delete(`/activities/participation/${participationId}`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-participation"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      toast({ title: "Student unenrolled" });
    },
    onError: () => {
      toast({ title: "Failed to unenroll student", variant: "destructive" });
    },
  });
}

// ========== SESSIONS ==========
export function useActivitySessions(filters?: {
  activityId?: string;
  fromDate?: string;
  toDate?: string;
  upcoming?: boolean;
}) {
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

  return useMutation({
    mutationFn: async ({ activityId, ...session }: Partial<ActivitySession> & { activityId: string }) => {
      const { data } = await backendApi.post(`/activities/${activityId}/sessions`, session);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-sessions"] });
      toast({ title: "Session scheduled successfully" });
    },
    onError: () => {
      toast({ title: "Failed to schedule session", variant: "destructive" });
    },
  });
}

export function useCancelSession() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const { data } = await backendApi.post(`/activities/sessions/${id}/cancel`, { reason });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-sessions"] });
      toast({ title: "Session cancelled" });
    },
    onError: () => {
      toast({ title: "Failed to cancel session", variant: "destructive" });
    },
  });
}

export function useRecordSessionAttendance() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, attendees }: { id: string; attendees: { studentId: string; present: boolean }[] }) => {
      const { data } = await backendApi.post(`/activities/sessions/${id}/attendance`, { attendees });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activity-sessions"] });
      toast({ title: "Attendance recorded" });
    },
    onError: () => {
      toast({ title: "Failed to record attendance", variant: "destructive" });
    },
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

  return useMutation({
    mutationFn: async (house: Partial<House>) => {
      const { data } = await backendApi.post("/activities/houses", house);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["houses"] });
      toast({ title: "House created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create house", variant: "destructive" });
    },
  });
}

export function useUpdateHouse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<House> & { id: string }) => {
      const response = await backendApi.patch(`/activities/houses/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["houses"] });
      toast({ title: "House updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update house", variant: "destructive" });
    },
  });
}

export function useAssignStudentToHouse() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: { studentId: string; houseId: string; academicYearId: string }) => {
      const response = await backendApi.post("/activities/houses/assign", data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["houses"] });
      toast({ title: "Student assigned to house" });
    },
    onError: () => {
      toast({ title: "Failed to assign student", variant: "destructive" });
    },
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

  return useMutation({
    mutationFn: async ({ houseId, ...data }: { houseId: string; studentId?: string; points: number; reason: string; academicYearId: string }) => {
      const response = await backendApi.post(`/activities/houses/${houseId}/points`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["house-points-leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["house-points-history"] });
      toast({ title: "Points awarded" });
    },
    onError: () => {
      toast({ title: "Failed to award points", variant: "destructive" });
    },
  });
}

export function useDeductHousePoints() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ houseId, ...data }: { houseId: string; studentId?: string; points: number; reason: string; academicYearId: string }) => {
      const response = await backendApi.post(`/activities/houses/${houseId}/deduct`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["house-points-leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["house-points-history"] });
      toast({ title: "Points deducted" });
    },
    onError: () => {
      toast({ title: "Failed to deduct points", variant: "destructive" });
    },
  });
}

// ========== STUDENT ACTIVITIES ==========
export function useStudentActivities(studentId: string) {
  return useQuery({
    queryKey: ["student-activities", studentId],
    queryFn: async () => {
      const { data } = await backendApi.get(`/activities/students/${studentId}`);
      return data.data as {
        activities: (Activity & { role: string; enrolledAt: string })[];
        house?: House;
      };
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

