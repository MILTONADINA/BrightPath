import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from 'sonner';

export interface ClinicVisit {
    id: string;
    tenant_id: string;
    student_id: string;
    visit_date: string;
    visit_time: string;
    reason: string;
    treatment?: string;
    status: 'observation' | 'discharged' | 'admitted' | 'referred';
    notes?: string;
    attended_by?: string;
    created_at: string;
    updated_at: string;
    student?: {
        id: string;
        first_name: string;
        last_name: string;
        admission_number: string;
        profiles?: {
            full_name: string;
        }
    };
}

export interface CreateClinicVisitInput {
    student_id: string;
    visit_date?: string;
    visit_time?: string;
    reason: string;
    treatment?: string;
    status: ClinicVisit['status'];
    notes?: string;
}

export function useClinicVisits() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['clinic-visits', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) throw new Error("No tenant context");
            
            const { data, error } = await supabase
                .from('clinic_visits')
                .select(`
                    *,
                    student:students(
                        id, 
                        first_name, 
                        last_name, 
                        admission_number
                    )
                `)
                .eq('tenant_id', profile.tenant_id)
                .order('created_at', { ascending: false });
                
            if (error) throw error;
            
            // Map the student relationship manually if needed, or rely on Supabase return
            // The select query joins 'students' but we need 'profiles' which might be on 'students' or related
            // For now assuming basic student info is enough or checking how 'students' is defined.
            // Actually 'profiles' is usually joined on student.id -> profiles.id
            
            return data as unknown as ClinicVisit[];
        },
        enabled: !!profile?.tenant_id
    });
}

export function useCreateClinicVisit() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: CreateClinicVisitInput) => {
            if (!profile?.tenant_id) throw new Error("No tenant context");
            
            const { data, error } = await supabase
                .from('clinic_visits')
                .insert({
                    ...input,
                    tenant_id: profile.tenant_id,
                    attended_by: profile.id
                })
                .select()
                .single();
                
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['clinic-visits'] });
            toast.success('Visit logged successfully');
        },
        onError: (error: unknown) => {
            const err = error as { message?: string };
            toast.error(err.message || 'Failed to log visit');
        },
    });
}
