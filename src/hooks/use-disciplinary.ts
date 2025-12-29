import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from 'sonner';
import { Database } from '@/integrations/supabase/types';

// Use actual Supabase types
type DisciplinaryIncidentRow = Database['public']['Tables']['disciplinary_incidents']['Row'];
type DisciplinaryIncidentInsert = Database['public']['Tables']['disciplinary_incidents']['Insert'];
type DisciplinaryIncidentUpdate = Database['public']['Tables']['disciplinary_incidents']['Update'];
type DisciplinarySanctionRow = Database['public']['Tables']['disciplinary_sanctions']['Row'];
type DisciplinaryHearingRow = Database['public']['Tables']['disciplinary_hearings']['Row'];

// Extended types with joins
export interface BehaviorIncident extends DisciplinaryIncidentRow {
  students?: { first_name: string; last_name: string } | null;
}

export type DisciplinaryHearing = DisciplinaryHearingRow;

export type DisciplinarySanction = DisciplinarySanctionRow;

export interface DisciplinaryStats {
  totalIncidents: number;
  activeSanctions: number;
  pendingHearings: number;
}

// ========== INCIDENTS ==========
export function useIncidents(filters?: {
  studentId?: string;
  severity?: string;
  status?: string;
  category?: string;
  fromDate?: string;
  toDate?: string;
}) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["behavior-incidents", filters, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
        
      let query = supabase
        .from('disciplinary_incidents')
        .select(`
            *,
            students:students(first_name, last_name)
        `)
        .eq('tenant_id', profile.tenant_id)
        .order('incident_date', { ascending: false });

      if (filters?.studentId) query = query.eq('student_id', filters.studentId);
      if (filters?.severity) query = query.eq('severity', filters.severity);
      if (filters?.status) query = query.eq('status', filters.status);
      if (filters?.category) query = query.eq('category', filters.category);
      if (filters?.fromDate) query = query.gte('incident_date', filters.fromDate);
      if (filters?.toDate) query = query.lte('incident_date', filters.toDate);
      
      const { data, error } = await query;
      if (error) throw error;
      return data as BehaviorIncident[];
    },
    enabled: !!profile?.tenant_id
  });
}

export function useCreateIncident() {
  const queryClient = useQueryClient();
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async (incident: Omit<DisciplinaryIncidentInsert, 'tenant_id'>) => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      
      const insertData: DisciplinaryIncidentInsert = {
        ...incident,
        tenant_id: profile.tenant_id,
        reported_by: incident.reported_by || user?.id,
      };

      const { data, error } = await supabase
        .from("disciplinary_incidents")
        .insert(insertData)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["behavior-incidents"] });
      toast.success("Incident reported successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to report incident");
    },
  });
}

export function useUpdateIncident() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...data }: DisciplinaryIncidentUpdate & { id: string }) => {
      const { data: updated, error } = await supabase
        .from("disciplinary_incidents")
        .update(data)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return updated;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["behavior-incidents"] });
      toast.success("Incident updated successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update incident");
    },
  });
}

// ========== HEARINGS ==========
export function useHearings(filters?: {
  incidentId?: string;
  studentId?: string;
  status?: string;
  upcoming?: boolean;
}) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["disciplinary-hearings", filters, profile?.tenant_id],
    queryFn: async () => {
       if (!profile?.tenant_id) throw new Error("No tenant context");
       let query = supabase
        .from('disciplinary_hearings')
        .select('*')
        .eq('tenant_id', profile.tenant_id)
        .order('hearing_date', { ascending: !!filters?.upcoming });

       if (filters?.incidentId) query = query.eq('incident_id', filters.incidentId);
       if (filters?.studentId) query = query.eq('student_id', filters.studentId);
       if (filters?.status) query = query.eq('status', filters.status);
       if (filters?.upcoming) query = query.gte('hearing_date', new Date().toISOString());

       const { data, error } = await query;
       if (error) throw error;
       return data as DisciplinaryHearing[];
    },
    enabled: !!profile?.tenant_id
  });
}

// ========== SANCTIONS ==========
export function useSanctions(filters?: {
  studentId?: string;
  incidentId?: string;
  type?: string;
  status?: string;
  active?: boolean;
}) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ["disciplinary-sanctions", filters, profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) throw new Error("No tenant context");
            let query = supabase
                .from('disciplinary_sanctions')
                .select('*')
                .eq('tenant_id', profile.tenant_id);

            if (filters?.studentId) query = query.eq('student_id', filters.studentId);
            if (filters?.incidentId) query = query.eq('incident_id', filters.incidentId);
            if (filters?.type) query = query.eq('sanction_type', filters.type);
            if (filters?.status) query = query.eq('status', filters.status);
            if (filters?.active) query = query.eq('status', 'active');

            const { data, error } = await query;
            if (error) throw error;
            return data as DisciplinarySanction[];
        },
        enabled: !!profile?.tenant_id
    });
}

// ========== STATS ==========
export function useDisciplinaryStats() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['disciplinary-stats', profile?.tenant_id],
        queryFn: async (): Promise<DisciplinaryStats> => {
            if (!profile?.tenant_id) return { totalIncidents: 0, activeSanctions: 0, pendingHearings: 0 };
            
            // Parallel fetches for counts
            // Use backend API for disciplinary stats
            try {
                const response = await backendApi.get('/disciplinary/stats');
                return response.data;
            } catch (error) {
                console.error('Failed to fetch disciplinary stats:', error);
                // Fallback to basic stats structure
                return {
                    totalIncidents: 0,
                    activeSanctions: 0,
                    pendingHearings: 0,
                };
            }
        },
        enabled: !!profile?.tenant_id
    });
}
