import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from 'sonner';
import { Database } from '@/integrations/supabase/types';

// Use actual Supabase types
type MedicalRecordRow = Database['public']['Tables']['medical_records']['Row'];
type MedicalRecordInsert = Database['public']['Tables']['medical_records']['Insert'];
type MedicalRecordUpdate = Database['public']['Tables']['medical_records']['Update'];

export type MedicalRecord = MedicalRecordRow;

export type CreateMedicalRecordInput = Omit<MedicalRecordInsert, 'tenant_id'>;

export function useMedicalRecords() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['medical-records', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) throw new Error("No tenant context");
            
            const { data, error } = await supabase
                .from('medical_records')
                .select('*')
                .eq('tenant_id', profile.tenant_id);
                
            if (error) throw error;
            return data as MedicalRecord[];
        },
        enabled: !!profile?.tenant_id
    });
}

export function useMedicalRecordByStudent(studentId: string) {
    return useQuery({
        queryKey: ['medical-records', 'student', studentId],
        queryFn: async () => {
            const { data, error } = await supabase
                .from('medical_records')
                .select('*')
                .eq('student_id', studentId)
                .maybeSingle();
                
            if (error) throw error;
            return data as MedicalRecord | null;
        },
        enabled: !!studentId,
    });
}

export function useCreateMedicalRecord() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: CreateMedicalRecordInput) => {
            if (!profile?.tenant_id) throw new Error("No tenant context");
            
            const insertData: MedicalRecordInsert = {
                ...input,
                tenant_id: profile.tenant_id,
            };

            const { data, error } = await supabase
                .from('medical_records')
                .insert(insertData)
                .select()
                .single();
                
            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['medical-records'] });
            toast.success('Medical record created successfully');
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to create medical record');
        },
    });
}

export function useUpdateMedicalRecord() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ studentId, data }: { studentId: string; data: MedicalRecordUpdate }) => {
            const updateData: MedicalRecordUpdate = {
                ...data,
                updated_at: new Date().toISOString(),
            };

            const { data: updated, error } = await supabase
                .from('medical_records')
                .update(updateData)
                .eq('student_id', studentId)
                .select()
                .single();
                
            if (error) throw error;
            return updated;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['medical-records'] });
            toast.success('Medical record updated successfully');
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to update medical record');
        },
    });
}

export function useDeleteMedicalRecord() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (studentId: string) => {
            const { error } = await supabase
                .from('medical_records')
                .delete()
                .eq('student_id', studentId);
                
            if (error) throw error;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['medical-records'] });
            toast.success('Medical record deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to delete medical record');
        },
    });
}
