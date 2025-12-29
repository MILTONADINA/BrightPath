import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/use-toast";

// Types
interface Alumni {
  id: string;
  student_id?: string;
  full_name: string;
  email?: string;
  phone?: string;
  graduation_year: number;
  last_class_id?: string;
  current_occupation?: string;
  current_employer?: string;
  location?: string;
  status: string;
  tenant_id: string;
  created_at: string;
  updated_at: string;
}

interface AlumniEmployment {
  id: string;
  alumni_id: string;
  company_name: string;
  position: string;
  start_date: string;
  end_date?: string;
  is_current: boolean;
  industry?: string;
}

interface AlumniEvent {
  id: string;
  title: string;
  description?: string;
  event_date: string;
  event_type: string;
  location?: string;
  max_attendees?: number;
  registration_deadline?: string;
  tenant_id: string;
}

interface AlumniStats {
  totalAlumni: number;
  activeAlumni: number;
  totalContributions: number;
  totalContributionAmount: number;
  upcomingEvents: number;
  graduationYearBreakdown: { graduation_year: number; _count: number }[];
}

// ========== ALUMNI ==========
export function useAlumni(filters?: {
  graduationYear?: number;
  classId?: string;
  search?: string;
  status?: string;
}) {
  return useQuery({
    queryKey: ["alumni", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.graduationYear) params.append("graduationYear", String(filters.graduationYear));
      if (filters?.classId) params.append("classId", filters.classId);
      if (filters?.search) params.append("search", filters.search);
      if (filters?.status) params.append("status", filters.status);
      
      const { data } = await backendApi.get(`/alumni?${params}`);
      return data.data as Alumni[];
    },
  });
}

export function useAlumniById(id: string) {
  return useQuery({
    queryKey: ["alumni", id],
    queryFn: async () => {
      const { data } = await backendApi.get(`/alumni/${id}`);
      return data.data as Alumni;
    },
    enabled: !!id,
  });
}

export function useCreateAlumni() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (alumni: Partial<Alumni>) => {
      const { data } = await backendApi.post("/alumni", alumni);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alumni"] });
      toast({ title: "Alumni record created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create alumni record", variant: "destructive" });
    },
  });
}

export function useUpdateAlumni() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<Alumni> & { id: string }) => {
      const response = await backendApi.patch(`/alumni/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alumni"] });
      toast({ title: "Alumni record updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update alumni record", variant: "destructive" });
    },
  });
}

export function useConvertToAlumni() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ studentId, graduationYear }: { studentId: string; graduationYear: number }) => {
      const { data } = await backendApi.post(`/alumni/convert/${studentId}`, { graduationYear });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alumni"] });
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast({ title: "Student converted to alumni successfully" });
    },
    onError: () => {
      toast({ title: "Failed to convert student to alumni", variant: "destructive" });
    },
  });
}

// ========== EMPLOYMENT ==========
export function useAddEmployment() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ alumniId, ...data }: Partial<AlumniEmployment> & { alumniId: string }) => {
      const response = await backendApi.post(`/alumni/${alumniId}/employment`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alumni"] });
      toast({ title: "Employment record added" });
    },
    onError: () => {
      toast({ title: "Failed to add employment record", variant: "destructive" });
    },
  });
}

// ========== EVENTS ==========
export function useAlumniEvents(filters?: {
  upcoming?: boolean;
  type?: string;
}) {
  return useQuery({
    queryKey: ["alumni-events", filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters?.upcoming) params.append("upcoming", "true");
      if (filters?.type) params.append("type", filters.type);
      
      const { data } = await backendApi.get(`/alumni/events?${params}`);
      return data.data as AlumniEvent[];
    },
  });
}

export function useCreateAlumniEvent() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (event: Partial<AlumniEvent>) => {
      const { data } = await backendApi.post("/alumni/events", event);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alumni-events"] });
      toast({ title: "Event created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create event", variant: "destructive" });
    },
  });
}

export function useRegisterForEvent() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ eventId, alumniId }: { eventId: string; alumniId: string }) => {
      const { data } = await backendApi.post(`/alumni/events/${eventId}/register`, { alumniId });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alumni-events"] });
      toast({ title: "Registered for event successfully" });
    },
    onError: () => {
      toast({ title: "Failed to register for event", variant: "destructive" });
    },
  });
}

// ========== STATS ==========
export function useAlumniStats() {
  return useQuery({
    queryKey: ["alumni-stats"],
    queryFn: async () => {
      const { data } = await backendApi.get("/alumni/stats/overview");
      return data.data as AlumniStats;
    },
  });
}

