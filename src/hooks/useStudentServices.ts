/**
 * Student Services Hooks
 * Certificates, achievements, and counseling
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { TablesInsert } from '@/types/database.types';
import { toast } from 'sonner';

export const useStudentCertificates = (studentId?: string) => {
    return useQuery({
        queryKey: ['student-certificates', studentId],
        queryFn: async () => {
            let query = supabase
                .from('student_certificates')
                .select(`
          *,
          student:students(first_name, last_name, admission_number)
        `)
                .order('issue_date', { ascending: false });

            if (studentId) query = query.eq('student_id', studentId);

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useStudentAchievements = (studentId?: string) => {
    return useQuery({
        queryKey: ['student-achievements', studentId],
        queryFn: async () => {
            let query = supabase
                .from('student_achievements')
                .select(`
          *,
          student:students(first_name, last_name, admission_number)
        `)
                .order('achievement_date', { ascending: false });

            if (studentId) query = query.eq('student_id', studentId);

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useCounselingSessions = (studentId?: string, counselorId?: string) => {
    return useQuery({
        queryKey: ['counseling-sessions', studentId, counselorId],
        queryFn: async () => {
            let query = supabase
                .from('counseling_sessions')
                .select(`
          *,
          student:students(first_name, last_name, admission_number),
          counselor:staff(first_name, last_name)
        `)
                .order('session_date', { ascending: false });

            if (studentId) query = query.eq('student_id', studentId);
            if (counselorId) query = query.eq('counselor_id', counselorId);

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
    });
};

export const useCreateCounselingSession = () => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (session: TablesInsert<'counseling_sessions'>) => {
            const { data, error } = await supabase
                .from('counseling_sessions')
                .insert(session)
                .select()
                .single();

            if (error) throw error;
            return data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['counseling-sessions'] });
            toast.success('Session recorded');
        },
    });
};
